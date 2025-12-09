/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useEffect, useCallback } from 'react';
import { streamDefinition, generateAsciiArt, AsciiArtData } from './services/geminiService';
import ContentDisplay from './components/ContentDisplay';
import SearchBar from './components/SearchBar';
import LoadingSkeleton from './components/LoadingSkeleton';
import AsciiArtDisplay from './components/AsciiArtDisplay';

// A curated list of "banger" words and phrases for the random button, translated to Russian.
const PREDEFINED_WORDS = [
  // List 1
  'Баланс', 'Гармония', 'Раздор', 'Единство', 'Фрагментация', 'Ясность', 'Двусмысленность', 'Присутствие', 'Отсутствие', 'Создание', 'Разрушение', 'Свет', 'Тень', 'Начало', 'Конец', 'Восход', 'Падение', 'Связь', 'Изоляция', 'Надежда', 'Отчаяние',
  // Complex phrases
  'Порядок и хаос', 'Свет и тень', 'Звук и тишина', 'Форма и бесформенность', 'Бытие и небытие', 'Присутствие и отсутствие', 'Движение и покой', 'Единство и многообразие', 'Конечное и бесконечное', 'Сакральное и мирское', 'Память и забвение', 'Вопрос и ответ', 'Поиск и открытие', 'Путешествие и назначение', 'Сон и реальность', 'Время и вечность', 'Я и Другой', 'Известное и неизвестное', 'Сказанное и несказанное', 'Видимое и невидимое',
  // List 2
  'Зигзаг', 'Волны', 'Спираль', 'Отскок', 'Наклон', 'Капля', 'Растяжение', 'Сжатие', 'Парение', 'Падение', 'Вращение', 'Таяние', 'Подъем', 'Скручивание', 'Взрыв', 'Стопка', 'Зеркало', 'Эхо', 'Вибрация',
  // List 3
  'Гравитация', 'Трение', 'Импульс', 'Инерция', 'Турбулентность', 'Давление', 'Напряжение', 'Колебание', 'Фрактал', 'Квант', 'Энтропия', 'Вихрь', 'Резонанс', 'Равновесие', 'Центрифуга', 'Эластичность', 'Вязкость', 'Преломление', 'Диффузия', 'Каскад', 'Левитация', 'Магнетизм', 'Поляризация', 'Ускорение', 'Сжатие', 'Волнистость',
  // List 4
  'Лиминальность', 'Эфемерность', 'Парадокс', 'Цайтгайст', 'Метаморфоза', 'Синестезия', 'Рекурсия', 'Эмерджентность', 'Диалектика', 'Апофения', 'Лимб', 'Поток', 'Возвышенное', 'Зловещее', 'Палимпсест', 'Химера', 'Пустота', 'Трансцендентность', 'Невыразимое', 'Квалиа', 'Гештальт', 'Симулякр', 'Бездна',
  // List 5
  'Экзистенциализм', 'Нигилизм', 'Солипсизм', 'Феноменология', 'Герменевтика', 'Деконструкция', 'Постмодерн', 'Абсурдизм', 'Катарсис', 'Епифания', 'Меланхолия', 'Ностальгия', 'Тоска', 'Грезы', 'Пафос', 'Этос', 'Логос', 'Мифос', 'Анамнез', 'Интертекстуальность', 'Метапроза', 'Поток', 'Лакуна', 'Цезура', 'Анжамбеман'
];
const UNIQUE_WORDS = [...new Set(PREDEFINED_WORDS)];


/**
 * Creates a simple ASCII art bounding box as a fallback.
 * @param topic The text to display inside the box.
 * @returns An AsciiArtData object with the generated art.
 */
const createFallbackArt = (topic: string): AsciiArtData => {
  const displayableTopic = topic.length > 20 ? topic.substring(0, 17) + '...' : topic;
  const paddedTopic = ` ${displayableTopic} `;
  const topBorder = `┌${'─'.repeat(paddedTopic.length)}┐`;
  const middle = `│${paddedTopic}│`;
  const bottomBorder = `└${'─'.repeat(paddedTopic.length)}┘`;
  return {
    art: `${topBorder}\n${middle}\n${bottomBorder}`
  };
};

const App: React.FC = () => {
  const [currentTopic, setCurrentTopic] = useState<string>('Гипертекст');
  const [content, setContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [asciiArt, setAsciiArt] = useState<AsciiArtData | null>(null);
  const [generationTime, setGenerationTime] = useState<number | null>(null);


  useEffect(() => {
    if (!currentTopic) return;

    let isCancelled = false;

    const fetchContentAndArt = async () => {
      // Set initial state for a clean page load
      setIsLoading(true);
      setError(null);
      setContent(''); // Clear previous content immediately
      setAsciiArt(null);
      setGenerationTime(null);
      const startTime = performance.now();

      // Kick off ASCII art generation, but don't wait for it.
      // It will appear when it's ready, without blocking the definition.
      generateAsciiArt(currentTopic)
        .then(art => {
          if (!isCancelled) {
            setAsciiArt(art);
          }
        })
        .catch(err => {
          if (!isCancelled) {
            console.error("Failed to generate ASCII art:", err);
            // Generate a simple fallback ASCII art box on failure
            const fallbackArt = createFallbackArt(currentTopic);
            setAsciiArt(fallbackArt);
          }
        });

      let accumulatedContent = '';
      try {
        for await (const chunk of streamDefinition(currentTopic)) {
          if (isCancelled) break;
          
          if (chunk.startsWith('Error:')) {
            throw new Error(chunk);
          }
          accumulatedContent += chunk;
          if (!isCancelled) {
            setContent(accumulatedContent);
          }
        }
      } catch (e: unknown) {
        if (!isCancelled) {
          const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
          setError(errorMessage);
          setContent(''); // Ensure content is clear on error
          console.error(e);
        }
      } finally {
        if (!isCancelled) {
          const endTime = performance.now();
          setGenerationTime(endTime - startTime);
          setIsLoading(false);
        }
      }
    };

    fetchContentAndArt();
    
    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTopic]);

  const handleWordClick = useCallback((word: string) => {
    const newTopic = word.trim();
    if (newTopic && newTopic.toLowerCase() !== currentTopic.toLowerCase()) {
      setCurrentTopic(newTopic);
    }
  }, [currentTopic]);

  const handleSearch = useCallback((topic: string) => {
    const newTopic = topic.trim();
    if (newTopic && newTopic.toLowerCase() !== currentTopic.toLowerCase()) {
      setCurrentTopic(newTopic);
    }
  }, [currentTopic]);

  const handleRandom = useCallback(() => {
    setIsLoading(true); // Disable UI immediately
    setError(null);
    setContent('');
    setAsciiArt(null);

    const randomIndex = Math.floor(Math.random() * UNIQUE_WORDS.length);
    const randomWord = UNIQUE_WORDS[randomIndex];

    // Prevent picking the same word twice in a row
    if (randomWord.toLowerCase() === currentTopic.toLowerCase()) {
      const nextIndex = (randomIndex + 1) % UNIQUE_WORDS.length;
      setCurrentTopic(UNIQUE_WORDS[nextIndex]);
    } else {
      setCurrentTopic(randomWord);
    }
  }, [currentTopic]);


  return (
    <div>
      <SearchBar onSearch={handleSearch} onRandom={handleRandom} isLoading={isLoading} />
      
      <header style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <h1 style={{ letterSpacing: '0.05em', textTransform: 'uppercase' }}>
          БЕСКОНЕЧНАЯ ВИКИ
        </h1>
        <AsciiArtDisplay artData={asciiArt} topic={currentTopic} />
      </header>
      
      <main>
        <div>
          <h2 style={{ marginBottom: '2rem', textTransform: 'capitalize' }}>
            {currentTopic}
          </h2>

          {error && (
            <div style={{ border: '1px solid #cc0000', padding: '1rem', color: '#cc0000' }}>
              <p style={{ margin: 0 }}>Произошла ошибка</p>
              <p style={{ marginTop: '0.5rem', margin: 0 }}>{error}</p>
            </div>
          )}
          
          {/* Show skeleton loader when loading and no content is yet available */}
          {isLoading && content.length === 0 && !error && (
            <LoadingSkeleton />
          )}

          {/* Show content as it streams or when it's interactive */}
          {content.length > 0 && !error && (
             <ContentDisplay 
               content={content} 
               isLoading={isLoading} 
               onWordClick={handleWordClick} 
             />
          )}

          {/* Show empty state if fetch completes with no content and is not loading */}
          {!isLoading && !error && content.length === 0 && (
            <div style={{ color: '#888', padding: '2rem 0' }}>
              <p>Контент не может быть создан.</p>
            </div>
          )}
        </div>
      </main>

      <footer className="sticky-footer">
        <p className="footer-text" style={{ margin: 0 }}>
          Бесконечная Вики от <a href="https://x.com/dev_valladares" target="_blank" rel="noopener noreferrer">Dev Valladares</a> · Создано с помощью Gemini 2.5 Flash Lite
          {generationTime && ` · ${Math.round(generationTime)}мс`}
        </p>
      </footer>
    </div>
  );
};

export default App;