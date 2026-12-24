const year = (academicYear, rows) => rows.map(([name, code = "", note = ""]) => ({ name, code, academicYear, note }));

export const CATALOG = [
  ...year("Honours 1st Year", [
    ["Microeconomics-I", "212201"], ["Macroeconomics-I", "212203"], ["Mathematics for Economist-I", "212205"],
    ["Statistics for Economist-I", "212207"],
    ["Introducing Sociology / Social Work", "212009", "Two alternative courses listed under one code."],
    ["History of Bangladesh: Language, Culture and Identity", "219901"],
    ["Information and Communication Technology Theory & Lab", "219903/219904"],
  ]),
  ...year("Honours 2nd Year", [
    ["Microeconomics-II", "222201"], ["Mathematics for Economist-II", "222203"], ["Statistics for Economist-II", "222205"],
    ["Basic Econometrics / Applied Economics", "222207"],
    ["Agricultural Economics / Allied Course", "", "No course code; looks like a placeholder slot."],
  ]),
  ...year("Honours 3rd Year", [
    ["Intermediate Macroeconomics", "232201"], ["Statistics for Economics", "232203"], ["Studies on Bangladesh Economy", "232205"],
    ["Development Economics", "232207"], ["International Economics-I", "232209"], ["Public Finance", "232211"],
    ["Urban Economics", "232213"], ["Agricultural and Rural Economics", "232215"],
  ]),
  ...year("Honours 4th Year", [
    ["Money, Banking and Finance", "242201"], ["International Economics-II", "242203"], ["Research Methodology", "242205"],
    ["Industrial Economics", "242207"], ["Environmental and Resource Economics", "242209"], ["Population and Health Economics", "242211"],
    ["Economic Thought", "242213"], ["Econometrics", "242215"], ["Economic Systems and Development Patterns", "242217"],
    ["Economics of Planning", "242219"], ["Islamic Economics", "242221"],
  ]),
  ...year("Masters", [
    ["Advanced Microeconomics", "412201"], ["Advanced Macroeconomics", "412203"], ["Mathematical Economics", "412205"],
    ["Econometric Methods", "412207"], ["Economic History & Comparative Systems", "412209"], ["Growth and Development Economics", "412211"],
    ["Industrial Organization & Policy", "412213"], ["Environmental, Resource & Energy Economics", "412215"],
    ["International Trade & Finance / Monetary Policy", "", "No course code; two alternative titles."],
  ]),
];
