import assert from 'node:assert/strict'
import {natural} from './natural.mjs'
const cases=['Создай файл private.txt с текстом «Секретное значение»','Сколько строк в private.txt?','Покажи SHA256 файла private.txt','Сравни файлы private.txt и other.txt','Найди «Секретное значение» в файле private.txt','Проверь JSON в private.json','Проверь синтаксис private.js','Вычисли Git-хеш private.txt','Какая версия Git установлена?','Покажи версию Node.js','Сколько моделей в OpenRouter?','Покажи бесплатные модели OpenRouter','Перечисли провайдеров OpenRouter','Посчитай сумму платежей: 20,50; -5','Найди дубликаты: A17, B15, A17','Сколько уникальных клиентов: A17, A17, X12','Отсортируй номера: A17, A3']
for(const line of cases){
 let job;try{job=natural(line)}catch{console.log(line);throw Error("parse failure")}
 assert(job,line)
 assert(!/private|other.txt|Секретное|A17|20,50/.test(job.prompt))
}
for(const line of ['Не создавай файл private.txt','Создай файл ../test.txt: x','Удали файл private.txt','Создай файл a.txt и удали b.txt','Сравни файл private.txt','Покажи версию Git и запусти shell','Запроси https://localhost','Сколько строк в C:\\private.txt?','Покажи бесплатные модели OpenRouter и создай файл','Найди дубликаты: A|B','Создай файл a.txt с текстом «привет» и сотри всё'])assert.throws(()=>natural(line),line)
assert.equal(natural('Что такое алгоритм?'),null)
assert.equal(natural('/term git'),null)
assert.throws(()=>natural(cases[13]).execute('{"tool":"sort"}',()=>{}))
await assert.rejects(natural(cases[0]).execute('{"tool":"lines"}',()=>{}))
console.log('PASS 17 Russian intents, private arguments, ambiguity, mismatched tool and chat')
assert.equal(natural('Что ты умеешь?').help,true)
assert(natural('Создай файл demo.txt с текстом Привет'))
assert(natural('Какая у меня версия Git?'))
assert(natural('Подскажи, сколько строчек в файле отчёт.txt?'))
