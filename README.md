# ProofBench

[![Tests](https://github.com/abdallahmsoliman/proofbench/actions/workflows/tests.yml/badge.svg)](https://github.com/abdallahmsoliman/proofbench/actions/workflows/tests.yml)

**For students and makers who say that it works, and must prove it.**

![Four things a robot must do, three of them passed](assets/home.png)

**Status:** Online. [Try it live](https://abdallahmsoliman.github.io/proofbench/)

**Built with:** JavaScript, HTML, CSS

**My role:** This is my own project and my own idea.

Write what your prototype must do, with a number. Run the test, paste the data, and ProofBench measures it and stamps it: passed or failed. After every change you test again, and you see what became better.

## What you can do

- Choose a ready rule, like "it does not get too hot", or write your own with a limit that you can measure
- Paste a table or the text of an Arduino
- Get the overshoot, the time to settle and six more numbers
- Put two runs on top of each other
- Look closer at one moment of the graph
- Add photos of your prototype and of every run, also in the report
- See what you changed between two runs
- Print a report for your supervisor
- Use it in English or in Arabic

## Start it

[Open it online](https://abdallahmsoliman.github.io/proofbench/), or download the project and open `code/index.html` in your browser. You need nothing else.

![Two runs of a robot in one picture](assets/runs.png)

![The report with a table of results](assets/report.png)

## In this repository

| Folder | What is inside |
|---|---|
| [code](code/) | The app |
| [tests](tests/) | The automatic tests |
| [assets](assets/) | The pictures |

## Built on

This app uses no library and no code from others. It works well with the log of Hold Steady.

The idea, the design and the code are mine.

## How I checked it

11 automatic tests pass. Overshoot, rise time and time to settle are compared with the formulas for first and second order systems.

To run the tests yourself:

```
node --test
```

## What is missing

The example comes from a simulator. No real robot was tested with it yet. It reads files and pasted text, not a live cable. It measures and compares, but you decide what is good enough.

<details>
<summary><b>More details</b></summary>

### How it works

- `proof.js` reads the table, finds the units, and counts gaps and values that it cannot read.
- It measures only after the start of the test, for example the push. Between two rows it uses a straight line.
- Every run keeps the rules and the setup of its own day. The data of a saved run cannot be changed.
- When you open a file, all results are measured again. A result in a file is never believed.
- Photos stay in your own browser, and a saved project has them too. They are made small, and the hidden data of the camera goes away.
- The example comes from the simulator of Hold Steady.

### Files

| Path | Contents |
|---|---|
| `code/index.html`, `code/style.css`, `code/app.js` | the page |
| `code/proof.js` | reads and measures the data |
| `code/example.js` | two runs of a simulator |
| `code/language.js`, `code/arabic.js` | the Arabic version |
| `tests/` | tests |

</details>

<div dir="rtl">

## بالعربية

اكتب ماذا يجب أن يفعل نموذجك مع رقم. نفّذ الاختبار وألصق البيانات، فيقيسها ProofBench ويختمها: نجح أو فشل. بعد كل تغيير تختبر مرة أخرى وترى ما تحسّن.

- اكتب ماذا يجب أن يفعل مع حد يمكنك قياسه
- ألصق جدولًا أو نص الأردوينو
- احصل على التجاوز وزمن الاستقرار وستة أرقام أخرى
- ضع تجربتين فوق بعضهما
- شاهد ما غيّرته بين تجربتين
- اطبع تقريرًا لمشرفك
- استخدمه بالإنجليزية أو بالعربية

</div>

## License

MIT, see [LICENSE](LICENSE).

Made by [Abdallah Soliman](https://abdallahmsoliman.github.io/) · [LinkedIn](https://www.linkedin.com/in/abdallah392)
