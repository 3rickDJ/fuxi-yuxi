# 第十七课 他在做什么呢

## Needs from architecture

- **Exercise id scheme (PRD §10.1 vs scan).** `docs/prd.md` §10.1 sketches five exercise
  item ids for lesson 17 (`ex-17-1` … `ex-17-5`), but the book prints **nine** exercise
  sections (练习 1–9: 语音, 替换, 组句, 给下列动词加上适当的宾语, 看图说话, 根据实际情况回答问题, 交际会话, 读后复述, 写汉字). This file documents all nine, in printed order. Decide the id
  mapping (nine ids per lesson, or a subset that is converted to cards and the rest
  marked `checklist`) before the validator ships.
- **No CC-CEDICT source in the workspace.** The `English gloss (CC-CEDICT style)`
  column is composed from the English glosses printed in the book, in CC-CEDICT
  `/…/` style; there is no `cedict` dump in the repo to verify `cedictId` strings
  character-for-character. Either add the dump to the validator inputs or accept
  book-derived glosses for `cedictId: null` items.
- **`source` page ranges in PRD §10.1 do not match the scan.** The sketch says
  `pdfPageRange: [31, 45]`, `bookPageRange: [21, 26]`; on the scan lesson 17 runs
  **PDF 32–45 = book 14–27** (PDF 31 = book 13 is the tail of lesson 16, PDF 46 =
  book 28 opens lesson 18). Correct the sketch or the fixture.
- **Vocabulary outside the 生词 list.** 练习 2 prints 补充生词 (飞机, 火车, 走路, 打的), 练习 5
  prints five picture captions (报纸, 跳舞, 唱歌, 照相, 游泳), and 练习 9 prints 14 写汉字
  characters (舍 正 录 教 乐 / 事 想 坐 挤 门 课 合 力 化). The template has no slot for
  these. They are recorded here inside 练习 / 朗读 but are not in the 生词 table; say
  whether they should become vocab items (`sourcePage` present, different list) or
  stay exercise-only.
- **Per-word audio timestamps.** 17-3.mp3 is one track for the whole 生词 list; no
  timestamps are derivable from the book. The `audio ref` column therefore carries
  the file only (`17-3.mp3`), not `#t=` offsets. Confirm the validator accepts a
  file-level ref or requires `#t=`.

| Field | Value |
| --- | --- |
| Lesson number | 17 |
| Book and volume | 汉语教程（第3版）第一册 下 / Chinese Course (3rd Edition) Book 1B |
| Edition | 第3版 (3rd edition) |
| PDF page range | 32–45 (PDF 31 = book 13 is lesson 16; PDF 46 = book 28 opens lesson 18) |
| Book page range | 14–27 |
| Audio files mapped to sections | `17-1.mp3` → 课文（一）他在做什么呢 (book p.14–15)<br>`17-2.mp3` → 课文（二）谁教你们语法 (book p.15–16)<br>`17-3.mp3` → 生词 (book p.16–17)<br>`17-4.mp3` → 练习 1 语音 — 辨音辨调 · 多音节连读 · 朗读 (book p.21). 确认：书页上 17-4 的音频图标印在「六 练习 → ① 语音 Phonetics」标题旁 |

Section pages on the scan (book / PDF): 课文（一）14–15 / 32–33 · 课文（二）15–16 / 33–34 ·
生词 16–17 / 34–35 · 注释 17–18 / 35–36 · 语法 18–20 / 36–38 · 语音 20–21 / 38–39 ·
练习 1–9 · 21–27 / 39–45.

## 课文 Text

### （一）他在做什么呢

（玛丽去找麦克，她问麦克的同屋爱德华，麦克在不在宿舍……）

玛丽：麦克在宿舍吗？
爱德华：在。
玛丽：他在做什么呢？
爱德华：我出来的时候，他正在听音乐呢。

（玛丽到麦克宿舍……）

玛丽：你是不是在听音乐呢？
麦克：没有，我正听课文录音呢。
玛丽：下午你有事儿吗？
麦克：没有事儿。
玛丽：我们一起去书店，好吗？
麦克：你要买什么书？
玛丽：我想买一本《汉英词典》。
麦克：咱们怎么去呢？
玛丽：坐车去吧。
麦克：今天星期六，坐车太挤，骑车去怎么样？
玛丽：行。

### （二）谁教你们语法

田芳：玛丽，这学期你们有几门课？
玛丽：现在只有四门课：综合课、口语课、听力课和阅读课。
田芳：有文化课和体育课吗？
玛丽：没有。
田芳：林老师教你们什么？
玛丽：她教我们听力和阅读。
田芳：谁教你们综合课和口语课？
玛丽：王老师。

### 拼音

#### （一）他在做什么呢

（玛丽去找麦克，她问麦克的同屋爱德华，麦克在不在宿舍……）
（Mǎlì qù zhǎo Màikè, tā wèn Màikè de tóng wū Àidéhuá, Màikè zài bu zài sùshè……）

玛丽：麦克在宿舍吗？ — Mǎlì: Màikè zài sùshè ma?
爱德华：在。 — Àidéhuá: Zài.
玛丽：他在做什么呢？ — Mǎlì: Tā zài zuò shénme ne?
爱德华：我出来的时候，他正在听音乐呢。 — Àidéhuá: Wǒ chūlai de shíhou, tā zhèngzài tīng yīnyuè ne.

（玛丽到麦克宿舍……）
（Mǎlì dào Màikè sùshè……）

玛丽：你是不是在听音乐呢？ — Mǎlì: Nǐ shì bu shì zài tīng yīnyuè ne?
麦克：没有，我正听课文录音呢。 — Màikè: Méiyǒu, wǒ zhèng tīng kèwén lùyīn ne.
玛丽：下午你有事儿吗？ — Mǎlì: Xiàwǔ nǐ yǒu shìr ma?
麦克：没有事儿。 — Màikè: Méiyǒu shìr.
玛丽：我们一起去书店，好吗？ — Mǎlì: Wǒmen yìqǐ qù shūdiàn, hǎo ma?
麦克：你要买什么书？ — Màikè: Nǐ yào mǎi shénme shū?
玛丽：我想买一本《汉英词典》。 — Mǎlì: Wǒ xiǎng mǎi yì běn 《Hàn-Yīng Cídiǎn》.
麦克：咱们怎么去呢？ — Màikè: Zánmen zěnme qù ne?
玛丽：坐车去吧。 — Mǎlì: Zuò chē qù ba.
麦克：今天星期六，坐车太挤，骑车去怎么样？ — Màikè: Jīntiān Xīngqīliù, zuò chē tài jǐ, qí chē qù zěnmeyàng?
玛丽：行。 — Màlì: Xíng.

#### （二）谁教你们语法

田芳：玛丽，这学期你们有几门课？ — Tián Fāng: Mǎlì, zhè xuéqī nǐmen yǒu jǐ mén kè?
玛丽：现在只有四门课：综合课、口语课、听力课和阅读课。 — Mǎlì: Xiànzài zhǐ yǒu sì mén kè: zōnghé kè, kǒuyǔ kè, tīnglì kè hé yuèdú kè.
田芳：有文化课和体育课吗？ — Tián Fāng: Yǒu wénhuà kè hé tǐyù kè ma?
玛丽：没有。 — Mǎlì: Méiyǒu.
田芳：林老师教你们什么？ — Tián Fāng: Lín lǎoshī jiāo nǐmen shénme?
玛丽：她教我们听力和阅读。 — Mǎlì: Tā jiāo wǒmen tīnglì hé yuèdú.
田芳：谁教你们综合课和口语课？ — Tián Fāng: Shéi jiāo nǐmen zōnghé kè hé kǒuyǔ kè?
玛丽：王老师。 — Màlì: Wáng lǎoshī.

> 拼音以书上印刷的拼写为准（例如 出来 chūlai、事儿 shìr、这学期 zhè xuéqī）；舞台提示的拼音为本文件补写，书上只印了汉字。

### Traducción

#### （一）他在做什么呢

（María va a buscar a Mike; le pregunta a Edward, el compañero de cuarto de Mike, si Mike está en el dormitorio…）

María: ¿Mike está en el dormitorio?
Eduardo: Sí, está.
María: ¿Qué está haciendo?
Eduardo: Cuando salí, él estaba escuchando música.

（María llega al dormitorio de Mike…）

María: ¿No estás escuchando música?
Mike: No; estoy escuchando la grabación del texto de la lección.

María: ¿Esta tarde tenés algo que hacer?
Mike: No tengo nada.
María: Vamos juntos a la librería, ¿te parece?
Mike: ¿Qué libro querés comprar?
María: Quiero comprar un 《Diccionario chino-inglés》.
Mike: ¿Y cómo vamos?
María: Vamos en colectivo (en transporte).
Mike: Hoy es sábado, el transporte está demasiado lleno; ¿qué tal si vamos en bicicleta?
María: De acuerdo.

#### （二）谁教你们语法

Tian Fang: María, ¿cuántas materias tenés este semestre?
María: Ahora tengo solo cuatro materias: chino integral, expresión oral, comprensión auditiva y lectura.
Tian Fang: ¿Tenés Cultura y Educación Física?
María: No.
Tian Fang: ¿Qué te enseña la profesora Lin?
María: Ella nos enseña comprensión auditiva y lectura.
Tian Fang: ¿Quién les enseña chino integral y expresión oral?
María: El profesor Wang.

## 生词 New words

| 汉字 | 拼音 | 词性 | English gloss (CC-CEDICT style) | Spanish gloss | audio ref |
| --- | --- | --- | --- | --- | --- |
| 在 | zài | 副 adv. | /in the process of; in the course of/ (state of an action in progress) | estar (en medio de), estar + gerundio | 17-3.mp3 |
| 出来 | chūlai | 动 v. | /to move from inside to outside/ | salir (de un lugar hacia fuera) | 17-3.mp3 |
| 来 | lái | 动 v. | /to come/ | venir | 17-3.mp3 |
| 正在 | zhèngzài | 副 adv. | /in the process of; in the course of/ (time point + state in progress) | estar en medio de, estar + gerundio (justo en ese momento) | 17-3.mp3 |
| 音乐 | yīnyuè | 名 n. | /music/ | música | 17-3.mp3 |
| 没有 | méiyǒu | 副、动 adv./v. | /no; not/ and /to not have/ | no (negación verbal); no tener | 17-3.mp3 |
| 正 | zhèng | 副 adv. | /in the process of; in the course of/ (progress of an action at a given time) | justo, precisamente (acción en curso en un momento dado) | 17-3.mp3 |
| 录音 | lùyīn | 名、动 n./v. | /recording/; /to record/ | grabación; grabar | 17-3.mp3 |
| 事儿 | shìr | 名 n. | /matter; thing; business/ | asunto, cosa, cuestión | 17-3.mp3 |
| 书店 | shūdiàn | 名 n. | /bookstore/ | librería | 17-3.mp3 |
| 想 | xiǎng | 能愿、动 optative v./v. | /to want to/; /to think/ | querer, tener ganas de; pensar | 17-3.mp3 |
| 汉英 | Hàn-Yīng | — (libro no imprime 词性) | /Chinese-English/ | chino-inglés | 17-3.mp3 |
| 坐 | zuò | 动 v. | /to travel by; to take (a vehicle)/ | tomar (un medio de transporte), ir en | 17-3.mp3 |
| 挤 | jǐ | 形、动 adj./v. | /crowded/; /to squeeze/ | lleno, atestado; apretar, exprimir | 17-3.mp3 |
| 骑 | qí | 动 v. | /to ride/ | andar en (bicicleta, caballo), montar | 17-3.mp3 |
| 行 | xíng | 动 v. | /all right; OK/ | está bien, de acuerdo | 17-3.mp3 |
| 学期 | xuéqī | 名 n. | /term; semester/ | semestre | 17-3.mp3 |
| 门 | mén | 量 m.w. | /a measure word for subjects in school/ | clasificador para materias/asignaturas | 17-3.mp3 |
| 课 | kè | 名 n. | /lesson; course/ | clase, asignatura, lección | 17-3.mp3 |
| 综合 | zōnghé | 动 v. | /comprehensive; integrated/ | integral, comprehensivo | 17-3.mp3 |
| 口语 | kǒuyǔ | 名 n. | /spoken language/ | lengua hablada, expresión oral | 17-3.mp3 |
| 听力 | tīnglì | 名 n. | /listening; listening comprehension/ | comprensión auditiva | 17-3.mp3 |
| 阅读 | yuèdú | 名 n. | /reading/ | lectura, comprensión de lectura | 17-3.mp3 |
| 文化 | wénhuà | 名 n. | /culture/ | cultura | 17-3.mp3 |
| 体育 | tǐyù | 名 n. | /physical training; physical education/ | educación física, deportes | 17-3.mp3 |
| 教 | jiāo | 动 v. | /to teach/ | enseñar, dar clase | 17-3.mp3 |

Count: the printed list is numbered 1–25; entry 2 (出来) prints a second row (来 lái), so the table has 26 rows, as printed (book p.16–17).

> `unverified`: the CC-CEDICT-style glosses are composed from the book's printed English
> glosses (no CC-CEDICT dump in the workspace to check `cedictId` verbatim); the
> `audio ref` is file-level because 17-3.mp3 is a single track for the whole list —
> no per-word timestamps are printed in the book.

## 语言点 Language points

### 注释 Zhùshì Notes (book p.17–18)

1. **语气助词「呢」用在疑问句句尾** — 呢 al final de una pregunta suaviza el tono (no pregunta nada nuevo: no es "what about…", acá el tono es de pregunta amable).
   - 咱们怎么去呢？ / Zánmen zěnme qù ne? (¿Cómo vamos?)
   - —— 骑车去吧。 / —— Qí chē qù ba. (Vamos en bicicleta.)
   - 他去不去呢？ / Tā qù bu qù ne? (¿Va o no va?)
   - 你上午去还是下午去呢？ / Nǐ shàngwǔ qù háishi xiàwǔ qù ne? (¿Vas por la mañana o por la tarde?)

2. **表示同意时说「行」** — para asentir se puede decir 行 (equivalente a "está bien", "dale", "de acuerdo"); la pregunta con 怎么样 propone un curso de acción.
   - ——（咱们）骑车去怎么样？ / —— (Zánmen) qí chē qù zěnmeyàng? (¿Qué tal si vamos en bicicleta?)
   - —— 行。 / —— Xíng. (Está bien.)
   - A: 坐车去吧。 / A: Zuò chē qù ba. (Vamos en colectivo.)
   - B: 行。 / B: Xíng. (Dale.)

### 语法 Yǔfǎ Grammar (book p.18–20)

3. **动作的进行：在 / 正在 / 正 + 动词 + 宾语（+ 呢）** — anteponiendo 在, 正在 o 正 al verbo (o agregando 呢 al final) se marca que la acción está en curso; 在 señala el estado en desarrollo, 正 el desarrollo en un momento dado, 正在 ambos; se pueden combinar con 呢 al final.
   - 你在做什么呢？ / Nǐ zài zuò shénme ne? (¿Qué estás haciendo?)
   - 我在听录音呢。 / Wǒ zài tīng lùyīn ne. (Estoy escuchando la grabación.)
   - 麦克正在做什么呢？ / Màikè zhèngzài zuò shénme ne? (¿Qué está haciendo Mike?)
   - 他正在看电视呢。 / Tā zhèngzài kàn diànshì ne. (Él está mirando la televisión.)
   - 他们正做什么呢？ / Tāmen zhèng zuò shénme ne? (¿Qué están haciendo ellos?)
   - 他们正上课呢。 / Tāmen zhèng shàngkè ne. (Están en clase.)
   - 麦克，你是不是在听音乐呢？ / Màikè, nǐ shì bu shì zài tīng yīnyuè ne? (Mike, ¿no estás escuchando música?)
   - 我没有听音乐，我在听课文录音呢。 / Wǒ méiyǒu tīng yīnyuè, wǒ zài tīng kèwén lùyīn ne. (No estaba escuchando música; estoy escuchando la grabación del texto.)
   - 他们在上课吗？ / Tāmen zài shàngkè ma? (¿Están en clase?)
   - 他们没在上课。 / Tāmen méi zài shàngkè. (No están en clase.)
   - Forma negativa: 没（有）+ 动词 o 没在 + 动词.
   - Verbos que **no** admiten 在/正在/正: 是, 有, 来, 去, 认识, etc. 不能说: * 正在是留学生呢。 (No se dice * 正在是留学生呢.)

4. **双宾语句 Double-object sentences** — algunos verbos toman dos objetos: el primero es el indirecto (persona) y el segundo el directo (cosa). Los verbos que los admiten son pocos: 教, 给, 借, 还, 问, 回答, 告诉, etc.
   - 王老师教我们课文和语法。 / Wáng lǎoshī jiāo wǒmen kèwén hé yǔfǎ. (El profesor Wang nos enseña el texto y la gramática.)
   - 玛丽给我一本英文杂志。 / Mǎlì gěi wǒ yì běn Yīngwén zázhì. (María me da una revista en inglés.)
   - 我问老师一个问题。 / Wǒ wèn lǎoshī yí ge wèntí. (Le hago una pregunta al profesor.)
   - 结构: 主语 + 动词 + 宾语₁（指人） + 宾语₂（指事物） (book p.20 table).

5. **询问动作行为的方式：怎么 + 动词** — 怎么 + verbo pregunta por el modo o método de una acción.
   - 咱们怎么去？ / Zánmen zěnme qù? (¿Cómo vamos?)
   - —— 骑车去吧。 / —— Qí chē qù ba. (Vamos en bicicleta.)
   - 你怎么去公园？ / Nǐ zěnme qù gōngyuán? (¿Cómo vas al parque?)
   - —— 我坐车去。 / —— Wǒ zuò chē qù. (Voy en transporte.)

### 语音 Yǔyīn Phonetics (book p.20–21)

6. **句重音（5）与「吧」的降调** — en la oración de doble objeto el objeto directo suele llevar el acento (´); la pregunta o el imperativo terminados en 吧 se leen con entonación descendente (↘).
   - 林老师教我们´听力。 / Lín lǎoshī jiāo wǒmen tīnglì. (Acento en 听力.)
   - 姐姐给我一本´词典。 / Jiějie gěi wǒ yì běn cídiǎn. (Acento en 词典.)
   - 你常去图书馆吧？ ↘ / Nǐ cháng qù túshūguǎn ba?
   - 你跟我一起去吧。 ↘ / Nǐ gēn wǒ yìqǐ qù ba.

## 朗读 Reading aloud

Items as printed in 五 语音 (book p.20–21) and 练习 1（3）朗读 (book p.21); audio: `17-4.mp3`.

| 朗读项目 | 拼音 |
| --- | --- |
| 林老师教我们听力（直接宾语重读） | Lín lǎoshī jiāo wǒmen tīnglì |
| 姐姐给我一本词典（直接宾语重读） | Jiějie gěi wǒ yì běn cídiǎn |
| 你常去图书馆吧？（降调 ↘） | Nǐ cháng qù túshūguǎn ba? |
| 你跟我一起去吧。（降调 ↘） | Nǐ gēn wǒ yìqǐ qù ba. |
| 怎么去 | zěnme qù |
| 怎么走 | zěnme zǒu |
| 怎么写 | zěnme xiě |
| 怎么读 | zěnme dú |
| 怎么用 | zěnme yòng |
| 怎么坐车 | zěnme zuò chē |
| 他在听音乐 | Tā zài tīng yīnyuè |
| 我在看信 | Wǒ zài kàn xìn |
| 他在看电视 | Tā zài kàn diànshì |
| 正在写信呢 | Zhèngzài xiě xìn ne |
| 正在发微信呢 | Zhèngzài fā wēixìn ne |
| 正在买东西呢 | Zhèngzài mǎi dōngxi ne |
| 正看电视呢 | Zhèng kàn diànshì ne |
| 正听录音呢 | Zhèng tīng lùyīn ne |
| 正跟朋友聊天儿呢 | Zhèng gēn péngyou liáotiānr ne |
| 王老师教我们语法 | Wáng lǎoshī jiāo wǒmen yǔfǎ |
| 我问你一个问题 | Wǒ wèn nǐ yí ge wèntí |
| 姐姐给我一本词典 | Jiějie gěi wǒ yì běn cídiǎn |

## 练习 Exercises

### 1 语音 Phonetics (`17-4.mp3`, book p.21)

> （1）辨音辨调 Distinguish the pronunciations and tones
>
> zěnme　zhème　shíhou　shítou
> yīnyuè　Yīngyǔ　shūdiàn　shuǐdiàn
> xiànzài　gāngcái　tǐyù　dìlǐ
>
> （2）多音节连读 Multisyllabic liaison
>
> gōnggòng cèsuǒ　gōnggòng jiāotōng
> gōngyòng diànhuà　gōnggòng chǎngsuǒ
>
> （3）朗读 Read out the following phrases
>
> 怎么去　怎么走　怎么写
> 怎么读　怎么用　怎么坐车
> 他在听音乐　我在看信　他在看电视
> 正在写信呢　正在发微信呢　正在买东西呢
> 正看电视呢　正听录音呢　正跟朋友聊天儿呢
> 王老师教我们语法　我问你一个问题　姐姐给我一本词典

1. 辨音辨调：zěnme / zhème / shíhou / shítou / yīnyuè / Yīngyǔ / shūdiàn / shuǐdiàn / xiànzài / gāngcái / tǐyù / dìlǐ
2. 多音节连读：gōnggòng cèsuǒ / gōnggòng jiāotōng / gōngyòng diànhuà / gōnggòng chǎngsuǒ
3. 朗读：见上列三组短语（另见「朗读 Reading aloud」表）

### 2 替换 Substitution exercises (book p.22)

> 补充生词 Supplementary words
>
> ① 飞机 fēijī plane
> ② 火车 huǒchē train
> ③ 走路 zǒu lù to walk; to go on foot
> ④ 打的 dǎ dī to take a taxi
>
> （1）A: 他在做什么呢？　B: 他在听录音呢。
> 　　替换：听音乐　看电视 / 读课文　预习生词 / 写汉字　复习语法
>
> （2）A: 你去的时候，他正在做什么呢？　B: 我去的时候，他正在发微信呢。
> 　　替换：看照片　聊天儿 / 听音乐　上网 / 做练习　写汉字
>
> （3）A: 我们怎么去？　B: 骑车去吧。
> 　　替换：坐车　坐火车 / 坐飞机　走路 / 打的
>
> （4）A: 林老师教你们什么？　B: 她教我们听力。
> 　　替换：王老师　语法 / 谢老师　口语 / 马老师　阅读 / 张老师　汉字

1. （1）他在听音乐呢。/ 他在看电视呢。/ 他在读课文呢。/ 他在预习生词呢。/ 他在写汉字呢。/ 他在复习语法呢。
2. （2）我去的时候，他正在看照片呢。/ 正在聊天儿呢。/ 正在听音乐呢。/ 正在上网呢。/ 正在做练习呢。/ 正在写汉字呢。
3. （3）坐车去吧。/ 坐火车去吧。/ 坐飞机去吧。/ 走路去吧。/ 打的去吧。
4. （4）王老师教我们语法。/ 谢老师教我们口语。/ 马老师教我们阅读。/ 张老师教我们汉字。

### 3 组句 Make sentences (book p.23)

1.
2. 给　一本　我爸爸　我　词典
3. 问题　老师　我们　常常　问
4. 常常　我　老师　问题的　回答
5. 我　中文　图书馆　一本　借　书　（注意：书上印的这份词表没有「在」，见答案说明）
6. 买　《汉英词典》　他　想　正　书店　去　呢

### 4 给下列动词加上适当的宾语 Add proper objects after the following verbs (book p.23)

1. 复习　______　______　______　______
2. 预习　______　______　______　______
3. 看　______　______　______　______
4. 教　______　______　______　______
5. 听　______　______　______　______
6. 坐　______　______　______　______

### 5 看图说话 Describe the pictures (book p.24–25)

> A: 他/她（们）正在做什么？
> B: ______________________。

1. 图（1）：一男子在书架旁看书
2. 图（2）：一女子坐着看报（图下注「报纸（bàozhǐ, newspaper）」）
3. 图（3）：两人跳舞（图下注「跳舞（tiào wǔ, to dance）」）
4. 图（4）：一女子拿话筒唱歌（图下注「唱歌（chàng gē, to sing）」）
5. 图（5）：一男子端着小杯喝茶（墙上有「茶」字）
6. 图（6）：一人盖着被子睡在床上
7. 图（7）：一男子在树下拍照（图下注「照相（zhào xiàng, to take pictures）」）
8. 图（8）：一人在水里游泳（图下注「游泳（yóu yǒng, to swim）」）
9. 图（9）：两人在饭桌前，桌上摆着菜，一人在指点
10. 图（10）：一女子手端饭碗、拿筷子，桌上有几盘菜

### 6 根据实际情况回答问题 Answer the questions according to the actual situations (book p.25)

1. 这个星期六你要去哪儿？
2. 你想什么时候去？
3. 你想怎么去？
4. 你要跟谁一起去？
5. 晚上你想在哪儿吃饭？
6. 你现在在哪儿学习汉语？
7. 你们有几个老师？
8. 谁教你们课文和语法？

### 7 交际会话 Communication (book p.25)

> （1）同意 Agreeing
> ① A: 坐车去吧。　B: 行。
> ② A: 你跟我一起去，好吗？　B: 好。
>
> （2）拒绝 Rejecting
> A: 下午跟我一起去商店，好吗？
> B: 对不起，下午我有事儿。明天去，行吗？
> A: 好吧。

### 8 读后复述 Read and retell (book p.26)

> （1）玛丽来找我的时候，我正在听课文录音呢。我问她有什么事儿，她说，下午要去书店买书，问我想不想跟她一起去。我也正想去书店。我问她要买什么书，她说，她没有《汉英词典》，想买一本。我也想买一本《汉英词典》。我问她怎么去，她说坐车去。我说，今天星期六，坐车太挤，书店不太远，骑车去比较好。她说行。下午，我们一起骑车去书店。
>
> （2）玛丽这学期有四门课，综合课、口语课、听力课和阅读课，没有文化课和体育课。林老师教她们听力和阅读，王老师教她们综合和口语。

### 9 写汉字 Write the characters (book p.26–27)

1. 舍 shè　2. 正 zhèng　3. 录 lù　4. 教 jiāo　5. 乐 yuè　6. 事 shì　7. 想 xiǎng　8. 坐 zuò　9. 挤 jǐ　10. 门 mén　11. 课 kè　12. 合 hé　13. 力 lì　14. 化 huà

### 答案 Answers

#### 1 语音 Phonetics — 答案

1. **答案:**
   - zěnme / 怎么 / zěnme / cómo
   - zhème / 这么 / zhème / tan, así
   - shíhou / 时候 / shíhou / momento, tiempo
   - shítou / 石头 / shítou / piedra
   - yīnyuè / 音乐 / yīnyuè / música
   - Yīngyǔ / 英语 / Yīngyǔ / inglés
   - shūdiàn / 书店 / shūdiàn / librería
   - shuǐdiàn / 水电 / shuǐdiàn / agua y electricidad
   - xiànzài / 现在 / xiànzài / ahora
   - gāngcái / 刚才 / gāngcái / recién, hace un momento
   - tǐyù / 体育 / tǐyù / educación física
   - dìlǐ / 地理 / dìlǐ / geografía
   - **Justificación:** 书只印拼音，汉字为本文件转写；shuǐdiàn 转写为「水电」属于猜测，标记 `unverified`。陷阱是 z/zh、shí/shí、shū/shuǐ、yīn/Yīng、tǐ/dì 的声母与声调对立，须成对对比读，不是词义练习。
2. **答案:**
   - gōnggòng cèsuǒ / 公共厕所 / gōnggòng cèsuǒ / baño público
   - gōnggòng jiāotōng / 公共交通 / gōnggòng jiāotōng / transporte público
   - gōngyòng diànhuà / 公用电话 / gōngyòng diànhuà / teléfono público
   - gōnggòng chǎngsuǒ / 公共场所 / gōnggòng chǎngsuǒ / lugar público
   - **Justificación:** 书只印拼音，四个汉字写法为本文件据词义转写，标记 `unverified`；练习目标是连读（三、四音节连读与「gōng-」序列），不是拼写。
3. **答案:** 见「朗读 Reading aloud」表（书上 20 个朗读条目 + 五 语音的两个重音句和两个降调句）。
   - **Justificación:** 朗读题无唯一文字答案；要按 17-4.mp3 跟读，注意「怎么 + 动词」组合，正/正在 + 动词 + 呢 句型，双宾语句直接宾语重读，以及句尾「吧」的降调。

#### 2 替换 Substitution exercises — 答案

1. **答案（分句（1））:** 他在听音乐呢。 / Tā zài tīng yīnyuè ne. / Está escuchando música.
   - **答案:** 他在看电视呢。 / Tā zài kàn diànshì ne. / Está mirando la televisión.
   - **答案:** 他在读课文呢。 / Tā zài dú kèwén ne. / Está leyendo el texto.
   - **答案:** 他在预习生词呢。 / Tā zài yùxí shēngcí ne. / Está preparando el vocabulario.
   - **答案:** 他在写汉字呢。 / Tā zài xiě Hànzì ne. / Está escribiendo caracteres chinos.
   - **答案:** 他在复习语法呢。 / Tā zài fùxí yǔfǎ ne. / Está repasando la gramática.
   - **Justificación:** 替换项直接换入「在 + 动词 + 宾语 + 呢」；注意 读课文（dú kèwén）不是 看课文。
2. **答案（分句（2））:** 我去的时候，他正在看照片呢。 / Wǒ qù de shíhou, tā zhèngzài kàn zhàopiàn ne. / Cuando llegué, él estaba mirando fotos.
   - **答案:** 我去的时候，他正在聊天儿呢。 / Wǒ qù de shíhou, tā zhèngzài liáotiānr ne. / Cuando llegué, él estaba charlando.
   - **答案:** 我去的时候，他正在听音乐呢。 / Wǒ qù de shíhou, tā zhèngzài tīng yīnyuè ne. / Cuando llegué, él estaba escuchando música.
   - **答案:** 我去的时候，他正在上网呢。 / Wǒ qù de shíhou, tā zhèngzài shàngwǎng ne. / Cuando llegué, él estaba navegando en internet.
   - **答案:** 我去的时候，他正在做练习呢。 / Wǒ qù de shíhou, tā zhèngzài zuò liànxí ne. / Cuando llegué, él estaba haciendo ejercicios.
   - **答案:** 我去的时候，他正在写汉字呢。 / Wǒ qù de shíhou, tā zhèngzài xiě Hànzì ne. / Cuando llegué, él estaba escribiendo caracteres.
   - **Justificación:** 陷阱：主语是叙事的「我」，被问的是「他」，替换项要接在「他正在……呢」里，不能换成「我」。
3. **答案（分句（3））:** 坐车去吧。 / Zuò chē qù ba. / Vamos en colectivo.
   - **答案:** 坐火车去吧。 / Zuò huǒchē qù ba. / Vamos en tren.
   - **答案:** 坐飞机去吧。 / Zuò fēijī qù ba. / Vamos en avión.
   - **答案:** 走路去吧。 / Zǒu lù qù ba. / Vamos caminando.
   - **答案:** 打的去吧。 / Dǎ dī qù ba. / Vamos en taxi.
   - **Justificación:** 全部用「替换项 + 去吧」的祈使式；「走路」本身已含「走」，别再加「坐」（*坐走路）。补充生词 打的 dǎ dī 是口语，正式说法是 坐出租车。
4. **答案（分句（4））:** 王老师教我们语法。 / Wáng lǎoshī jiāo wǒmen yǔfǎ. / El profesor Wang nos enseña gramática.
   - **答案:** 谢老师教我们口语。 / Xiè lǎoshī jiāo wǒmen kǒuyǔ. / El profesor Xie nos enseña expresión oral.
   - **答案:** 马老师教我们阅读。 / Mǎ lǎoshī jiāo wǒmen yuèdú. / La profesora Ma nos enseña lectura.
   - **答案:** 张老师教我们汉字。 / Zhāng lǎoshī jiāo wǒmen Hànzì. / El profesor Zhang nos enseña caracteres chinos.
   - **Justificación:** 双宾语句：第一个宾语指人（我们），第二个指事物；问句用「她教我们听力」，答句主语换老师。注意 教 作「enseñar」读 jiāo（jiào 是名词义「enseñanza」，如 教育）。

#### 3 组句 Make sentences — 答案

1. **答案:** 林老师教我们阅读和听力。 / Lín lǎoshī jiāo wǒmen yuèdú hé tīnglì. / La profesora Lin nos enseña lectura y comprensión auditiva.
   - **Justificación:** 双宾语句；「和」连接并列的两个直接宾语，必须放在「我们」之后。
2. **答案:** 我爸爸给我一本词典。 / Wǒ bàba gěi wǒ yì běn cídiǎn. / Mi papá me da un diccionario.
   - **Justificación:** 主语是「我爸爸」整体；给 + 人 + 事物；「一本」是「词典」的量词短语。
3. **答案:** 我们常常问老师问题。 / Wǒmen chángcháng wèn lǎoshī wèntí. / Nosotros le preguntamos seguido al profesor.
   - **Justificación:** 常常 是状语，紧贴动词前；问 带双宾语（老师 + 问题）。
4. **答案:** 我常常回答老师的问题。 / Wǒ chángcháng huídá lǎoshī de wèntí. / Yo respondo seguido las preguntas del profesor.
   - **Justificación:** 陷阱：「的」把「老师的问题」变成偏正短语（定语 + 中心语），所以这里只能排成「回答 + 老师的问题」，不能排成双宾语「回答老师问题」。
5. **答案:** 我在图书馆借一本中文书。 / Wǒ zài túshūguǎn jiè yì běn Zhōngwén shū. / Pido prestado un libro en chino en la biblioteca.
   - **Justificación:** **陷阱：书上印的词表里没有「在」**（原条目为「（5）我　中文　图书馆　一本　借　书」）。按本课语法（在 + 地点 + 动词，介词短语在动词前），正确的句子是 **我在图书馆借一本中文书**；印出来的词表缺「在」，几乎可以肯定是第三版的排印错误（errata）。若严格只用印出的六个词，组不出合语法的句子，所以这里按补出「在」作答。
6. **答案:** 他正想去书店买《汉英词典》呢。 / Tā zhèng xiǎng qù shūdiàn mǎi 《Hàn-Yīng Cídiǎn》 ne. / Justo está pensando en ir a la librería a comprar el 《Diccionario chino-inglés》.
   - **Justificación:** 正 + 想（能愿动词）+ 去书店 + 买《汉英词典》 + 呢；「呢」收在句尾，标志进行/当前意向，不能插在中间。

#### 4 给下列动词加上适当的宾语 — 答案

> 本题是开放题：每个动词写四个合适的宾语即可。以下是书本词汇范围内的参考搭配；其他合语法的搭配同样正确。

1. **答案:** 复习生词 / 复习课文 / 复习语法 / 复习汉字 — fùxí shēngcí / fùxí kèwén / fùxí yǔfǎ / fùxí Hànzì / repasar el vocabulario, el texto, la gramática, los caracteres
   - **Justificación:** 复习 是及物动词，宾语是学过的内容（名词短语），不用双宾语。
2. **答案:** 预习生词 / 预习课文 / 预习语法 / 预习新词 — yùxí shēngcí / yùxí kèwén / yùxí yǔfǎ / yùxí xīncí / preparar el vocabulario, el texto, la gramática, las palabras nuevas
   - **Justificación:** 预习 与 复习 相对：前者是课前，后者是课后。
3. **答案:** 看书 / 看电视 / 看照片 / 看电影 — kàn shū / kàn diànshì / kàn zhàopiàn / kàn diànyǐng / leer un libro, ver la televisión, mirar fotos, ver una película
   - **Justificación:** 看 的宾语范围很广；「看 + 书」汉语说 看书（不是 *读看电视 之类的混搭）。
4. **答案:** 教我们语法 / 教他们听力 / 教口语 / 教汉语 — jiāo wǒmen yǔfǎ / jiāo tāmen tīnglì / jiāo kǒuyǔ / jiāo Hànyǔ / enseñarnos gramática, enseñarles comprensión auditiva, enseñar expresión oral, enseñar chino
   - **Justificación:** 陷阱：教 是双宾动词，前两个答案用双宾语（人 + 事物）；后两个用单宾语也可，但写成双宾语更符合本课句型。
5. **答案:** 听音乐 / 听录音 / 听课文 / 听广播 — tīng yīnyuè / tīng lùyīn / tīng kèwén / tīng guǎngbō / escuchar música, escuchar la grabación, escuchar el texto, escuchar la radio
   - **Justificación:** 听 后接声音类名词；「听课文」即听课文录音，符合课文语境。
6. **答案:** 坐车 / 坐火车 / 坐飞机 / 坐出租车 — zuò chē / zuò huǒchē / zuò fēijī / zuò chūzūchē / tomar el colectivo, el tren, el avión, el taxi
   - **Justificación:** 坐 作动词表示「乘（交通工具）」时直接接交通工具名词；也可以说 打的（dǎ dī），但不能说 *坐走路。

#### 5 看图说话 — 答案

> A 问句固定为「他/她（们）正在做什么？」。以下 B 的答案是对图画的描述；只有（2）（3）（4）（7）（8）在书上印有图注，其余为据图画推断（`unverified`）。

1. **答案:** 他正在看书。 / Tā zhèngzài kàn shū. / Él está leyendo un libro.
   - **Justificación:** 图（1）无印刷图注；据画（男子在书架旁捧书）推断，`unverified`。可接受 他正在看一本书。
2. **答案:** 她正在看报纸。 / Tā zhèngzài kàn bàozhǐ. / Ella está leyendo el diario.
   - **Justificación:** 图注印刷为「报纸（bàozhǐ, newspaper）」，动词用 看。
3. **答案:** 他们正在跳舞。 / Tāmen zhèngzài tiào wǔ. / Ellos están bailando.
   - **Justificación:** 图注「跳舞（tiào wǔ, to dance）」，两人用 他们。
4. **答案:** 她正在唱歌。 / Tā zhèngzài chàng gē. / Ella está cantando.
   - **Justificación:** 图注「唱歌（chàng gē, to sing）」，拿话筒 → 唱歌。
5. **答案:** 他正在喝茶。 / Tā zhèngzài hē chá. / Él está tomando té.
   - **Justificación:** 图（5）无印刷图注；画中墙上挂「茶」字卷轴、男子端小杯 → 喝茶，`unverified`（「茶 chá」从图上可读，动词为推断）。
6. **答案:** 她正在睡觉。 / Tā zhèngzài shuìjiào. / Ella está durmiendo.
   - **Justificación:** 图（6）无印刷图注；画中人物盖被卧床 → 睡觉，`unverified`。
7. **答案:** 他正在照相。 / Tā zhèngzài zhào xiàng. / Él está sacando fotos.
   - **Justificación:** 图注「照相（zhào xiàng, to take pictures）」。
8. **答案:** 他们正在游泳。 / Tāmen zhèngzài yóuyǒng. / Ellos están nadando.
   - **Justificación:** 图注「游泳（yóu yǒng, to swim）」；画中只见一人，也可答 他正在游泳。
9. **答案:** 他们正在点菜。 / Tāmen zhèngzài diǎn cài. / Ellos están pidiendo la comida. （另一读：他们正在吃饭。）
   - **Justificación:** 图（9）无印刷图注；画中二人在饭桌旁、桌上摆菜、一人抬手向菜盘 → 点菜 或 吃饭 皆可，`unverified`。
10. **答案:** 她正在吃饭。 / Tā zhèngzài chī fàn. / Ella está comiendo.
    - **Justificación:** 图（10）无印刷图注；画中女子端碗拿筷、桌上有菜 → 吃饭，`unverified`。

#### 6 根据实际情况回答问题 — 答案

> 开放题：答案随学生本人情况变化。以下是参考答句（用「在/正在……呢」与「怎么 + 动词」句型）；任何如实、合语法的回答都可以。

1. **答案:** 这个星期六我要去书店。 / Zhège xīngqīliù wǒ yào qù shūdiàn. / Este sábado voy a ir a la librería.
   - **Justificación:** 问「去哪儿」，答地点；也可答 我要去图书馆 / 我要去公园。
2. **答案:** 我想上午去。 / Wǒ xiǎng shàngwǔ qù. / Quiero ir por la mañana.
   - **Justificación:** 问「什么时候」，时间词放在动词前（上午 / 下午 / 晚上）。
3. **答案:** 我想坐车去。 / Wǒ xiǎng zuò chē qù. / Quiero ir en transporte.
   - **Justificación:** 问「怎么去」，答「坐 + 交通工具 + 去」（或 骑车去 / 走路去）。
4. **答案:** 我要跟我的朋友一起去。 / Wǒ yào gēn wǒ de péngyou yìqǐ qù. / Voy con mi amigo.
   - **Justificación:** 问「跟谁一起去」，用「跟 + 人 + 一起 + 动词」。
5. **答案:** 晚上我想在食堂吃饭。 / Wǎnshang wǒ xiǎng zài shítáng chīfàn. / A la noche quiero comer en el comedor.
   - **Justificación:** 问「在哪儿」，用「在 + 地点 + 动词」的介词短语前置。
6. **答案:** 我现在在大学学习汉语。 / Wǒ xiànzài zài dàxué xuéxí Hànyǔ. / Ahora estudio chino en la universidad.
   - **Justificación:** 两个「在」缺一不可：我**现在**（时间）+ **在**大学（地点）+ 学习汉语；这正是 组句 第（5）题的「在 + 地点 + 动词」结构。
7. **答案:** 我们有两个老师。 / Wǒmen yǒu liǎng ge lǎoshī. / Tenemos dos profesores.
   - **Justificación:** 问「几个」要用数量词回答；老师 的量词是 个。
8. **答案:** 林老师教我们课文和语法。 / Lín lǎoshī jiāo wǒmen kèwén hé yǔfǎ. / La profesora Lin nos enseña el texto y la gramática.
   - **Justificación:** 双宾语句：主语（谁）+ 教 + 我们 + 课文和语法。

#### 7 交际会话 Communication — 答案

1. **答案（（1）同意 ①）:** B: 行。 / Xíng. / Dale, está bien.
   - **答案（（1）同意 ②）:** B: 好。 / Hǎo. / Bueno, sí.
   - **Justificación:** 「吧」的问句/祈使句用降调读；同意时说 行 / 好 / 好吧，不说 *是。
2. **答案（（2）拒绝）:** 按书上范例：B: 对不起，下午我有事儿。明天去，行吗？ / Duìbuqǐ, xiàwǔ wǒ yǒu shìr. Míngtiān qù, xíng ma? / Perdón, esta tarde tengo algo que hacer. ¿Vamos mañana?
   - **答案:** 可替换的拒绝：B: 对不起，下午我有事儿。明天去，怎么样？ / Duìbuqǐ, xiàwǔ wǒ yǒu shìr. Míngtiān qù, zěnmeyàng?
   - **Justificación:** 拒绝时先说「对不起」再给理由（我有事儿）并提议替代时间；「明天去，行吗？」用「行」征求同意，与注释 2 呼应。

#### 8 读后复述 Read and retell — 答案

> 复述题没有唯一文字答案；以下是把原文压缩成骨干句的参考复述（原文本课已印拼音，这里给骨干句与译文）。

1. **答案:** 玛丽来找我的时候，我正在听课文录音。她说下午要去书店买书。我也有事儿去书店，我们一起去。她怎么去？坐车太挤，骑车去比较好。下午我们一起骑车去书店。
   - 拼音: Mǎlì lái zhǎo wǒ de shíhou, wǒ zhèngzài tīng kèwén lùyīn. Tā shuō xiàwǔ yào qù shūdiàn mǎi shū. Wǒ yě yǒu shìr qù shūdiàn, wǒmen yìqǐ qù. Tā zěnme qù? Zuò chē tài jǐ, qí chē qù bǐjiào hǎo. Xiàwǔ wǒmen yìqǐ qí chē qù shūdiàn.
   - Traducción: Cuando María vino a buscarme, yo estaba escuchando la grabación del texto. Dijo que a la tarde iba a la librería a comprar un libro. Yo también tenía que ir a la librería; vamos juntos. ¿Cómo va? El transporte está demasiado lleno; ir en bicicleta es mejor. A la tarde fuimos juntos a la librería en bicicleta.
   - **Justificación:** 复述必须用第一人称「我」（原文是迈克/爱德华式叙述的口吻），并且保留 在/正在……呢（当时正在做的事）和「怎么去」的问答结构。
2. **答案:** 玛丽这学期有四门课：综合课、口语课、听力课和阅读课，没有文化课和体育课。林老师教她们听力和阅读，王老师教她们综合和口语。
   - 拼音: Mǎlì zhè xuéqī yǒu sì mén kè: zōnghé kè, kǒuyǔ kè, tīnglì kè hé yuèdú kè, méiyǒu wénhuà kè hé tǐyù kè. Lín lǎoshī jiāo tāmen tīnglì hé yuèdú, Wáng lǎoshī jiāo tāmen zōnghé hé kǒuyǔ.
   - Traducción: María tiene cuatro materias este semestre: chino integral, expresión oral, comprensión auditiva y lectura; no tiene Cultura ni Educación Física. La profesora Lin les enseña auditiva y lectura, y el profesor Wang les enseña integral y oral.
   - **Justificación:** 陷阱：原文用「她们」（第三人称复数女性，指玛丽和她同学），不是「我们」；数量用「门」作量词。

#### 9 写汉字 Write the characters — 答案

1. **答案:** 舍 shè / tienda, casa (舍不得 等词的构字)
2. **答案:** 正 zhèng / recto, justo; 正在
3. **答案:** 录 lù / grabar, registrar; 录音
4. **答案:** 教 jiāo / enseñar
5. **答案:** 乐 yuè / música (lè 是「alegre」)
6. **答案:** 事 shì / asunto; 事儿
7. **答案:** 想 xiǎng / querer, pensar
8. **答案:** 坐 zuò / sentarse; tomar (transporte)
9. **答案:** 挤 jǐ / lleno, apretar
10. **答案:** 门 mén / puerta; clasificador de materias
11. **答案:** 课 kè / clase, lección
12. **答案:** 合 hé / juntar, unir; 综合
13. **答案:** 力 lì / fuerza; 听力、体育
14. **答案:** 化 huà / -ización, transformar; 文化
   - **Justificación:** 写汉字题没有判断性答案：按书上的笔顺格描摹即可（书 p.26 印 舍 正 录 教 乐，书 p.27 印 事 想 坐 挤 门 课 合 力 化），须注意 教 的笔顺与 乐/录 的捺笔位置；本表西班牙语释义为参考义，不是书上印的释义。

## 待核对 Spot-check status

- [ ] Page references match the scan (PDF and book pages) — 本文件按 PDF 32–45 / book 14–27 填写；PRD §10.1 仍是 31–45 / 21–26，见顶部 Needs from architecture
- [ ] Vocabulary count matches the book — 印刷条目 25 条（含 出来 下的小条目 来，共 26 行，book p.16–17）
- [ ] Every exercise item and answer checked against the scan — 练习 1–9 全部抄录，答案为本文件所写
- [ ] Pinyin, Spanish glosses and language-point explanations checked — 课文/生词拼音依书上印刷；练习 1 的 `unverified` 转写需人核对
- [ ] Audio file mapping checked — 17-1/17-2/17-3/17-4 对应图标位置已核对；四个 Drive 链接均可下载（HTTP 200, audio/mpeg）

### 需要人工处理的 unverified 项

- 练习 1（1）辨音辨调：书上只印拼音，汉字的转写（尤其 `shuǐdiàn` → 水电）为推断，`unverified`。
- 练习 1（2）多音节连读：四个连读词的汉字（公共厕所 / 公共交通 / 公用电话 / 公共场所）为据拼音转写，书上未印，`unverified`。
- 练习 5 图（1）（5）（6）（9）（10）无印刷图注，答案动词为据图推断，`unverified`（（2）（3）（4）（7）（8）有印刷图注）。
- 生词表的 `audio ref` 只到文件粒度（17-3.mp3 一条音轨覆盖全表），没有逐词时间戳；等架构确认是否需要 `#t=`。
- CC-CEDICT 风格英文释义由书上印刷英释整理，工作区内没有 CEDICT 数据文件，未逐字符比对 `cedictId`。
- 注释/语法例句、语言点的拼音是依书上印刷和标准读音补的（书在语法部分不逐句印拼音）。
- 五 语音 的两个重音句，「重读」标记按书上印的撇号位置（听力、词典）；降调箭头位置已照抄。

## Needs from architecture

See the block of the same name at the top of this file (schema questions: exercise id scheme,
CC-CEDICT source, PRD page ranges, supplementary vocabulary slot, audio ref granularity).
