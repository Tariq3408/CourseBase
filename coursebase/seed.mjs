import { writeFileSync } from "node:fs";
let s = "INSERT INTO demo VALUES(1);\n";
const schools = `UF University of Florida
FSU Florida State University
UCF University of Central Florida
USF University of South Florida
FIU Florida International University
FAU Florida Atlantic University
UNF University of North Florida
FGCU Florida Gulf Coast University
FAMU Florida A&M University
FPU Florida Polytechnic University
NCF New College of Florida
UWF University of West Florida
UM University of Miami
FIT Florida Institute of Technology
NSU Nova Southeastern University
RC Rollins College
UT University of Tampa
MDC Miami Dade College
VC Valencia College
SFC Santa Fe College
BC Broward College
TSC Tallahassee State College
HCC Hillsborough Community College
SPC St. Petersburg College
EC Eckerd College`.split("\n");
if (process.argv.includes("--schools")) {
  writeFileSync(
    "schools.sql",
    schools
      .map((row) => {
        const [abbr, ...parts] = row.split(" ");
        return (
          "INSERT OR IGNORE INTO schools(abbr,name) VALUES('" +
          abbr +
          "','" +
          parts.join(" ") +
          "');"
        );
      })
      .join("\n"),
  );
  process.exit(0);
}
schools.forEach((row, i) => {
  let [a, ...n] = row.split(" ");
  s +=
    "INSERT INTO schools(abbr,name) VALUES('" +
    a +
    "','" +
    n.join(" ") +
    "');\n";
  for (let p of ["Maya Linden", "Owen Vale", "Alina Reed"])
    s += `INSERT INTO professors(sid,name,key) VALUES(${i + 1},'${p}','${p.toLowerCase().replace(" ", "")}');\n`;
});
for (let i = 1; i <= 40; i++)
  s += `INSERT INTO users(username,password,name,avatar) VALUES('demo${i}','disabled','${["River", "Jordan", "Alex", "Taylor", "Robin", "Sam", "Jess"][i % 7]} ${String.fromCharCode(65 + (i % 26))}.',${i % 6});\n`;
let courses = [
  "COP3502|Programming Fundamentals I|Computer Science",
  "PSY2012|General Psychology|Psychology",
  "MAC2311|Calculus I|Mathematics",
  "BSC2010|General Biology I|Biology",
  "ENC1101|English Composition I|English",
  "CHM2045|General Chemistry I|Chemistry",
  "ECO2023|Principles of Microeconomics|Economics",
  "PHY2048|Physics with Calculus I|Physics",
];
let notes = [
  "The weekly practice sets made exam prep much easier. Start them early.",
  "Office hours helped me connect the lectures to the assignments.",
  "Fast pace after the midterm. I found a small study group really helpful.",
  "Clear lectures and useful examples. Budget extra time for the final project.",
  "The short quizzes kept me on track with the readings.",
];
for (let i = 0; i < 100; i++) {
  let sid = i < 5 ? [1, 2, 3, 4, 5][i] : 1 + (i % 25);
  let [code, name, dep] = courses[i % 8].split("|");
  s += `INSERT INTO departments(sid,name) VALUES(${sid},'${dep}');
INSERT INTO courses(sid,code,name,did,credits) VALUES(${sid},'${code}','${name}',${i + 1},${3 + (i % 2)});\n`;
  for (let j = 0; j < 3; j++)
    s += `INSERT INTO teaching(cid,pid) VALUES(${i + 1},${3 * sid - j});\n`;
  for (let j = 0; j < (i === 99 ? 0 : 32 - ((i * 7) % 25)); j++) {
    let q = [5, 5, 4, 4, 5, 3, 4][j % 7],
      d = [4, 2, 5, 3, 2, 4, 3, 5][i % 8];
    s += `INSERT INTO reviews(uid,cid,pid,term,year,w,d,e,l,body,grade,hours,created) VALUES(${j + 1},${i + 1},${sid * 3 - (j % 3)},'${j % 2 ? "Fall" : "Spring"}',${2025 - (j % 3)},${d - (j % 2)},${d},${q - (i % 3 === 1 ? 1 : 0)},${j % 5 ? 5 : 4},'${notes[j % 5]}','${j % 2 ? "A" : "B+"}',${d + (j % 5)},unixepoch()-${i * 3600 + j * 86400});\n`;
  }
}
writeFileSync("seed.sql", s);
