"use strict";

const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const historyList = document.getElementById("history-list");
const calculator = document.querySelector(".calculator");
const MAX_HISTORY = 20;

let expression = "";
let justCalculated = false;
let hasError = false;
const history = [];

function prettyExpression(value) {
  return value.replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−");
}

function currentNumberStart(value) {
  let index = value.length - 1;
  while (index >= 0 && /[\d.]/.test(value[index])) index--;
  if (value[index] === "-" && (index === 0 || /[+\-*/]/.test(value[index - 1]))) index--;
  return index + 1;
}

function updateDisplay() {
  expressionDisplay.textContent = expression ? prettyExpression(expression) : "0";
  resultDisplay.classList.toggle("is-error", hasError);

  if (hasError) {
    resultDisplay.textContent = "Error";
    return;
  }

  if (!expression) {
    resultDisplay.textContent = "0";
    return;
  }

  try {
    const value = evaluateExpression(expression);
    resultDisplay.textContent = formatNumber(value);
  } catch {
    resultDisplay.textContent = "—";
  }
}

function formatNumber(value) {
  if (!Number.isFinite(value)) throw new Error("Resultado no finito");
  const rounded = Number(value.toPrecision(12));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function tokenize(value) {
  const tokens = [];
  let index = 0;

  while (index < value.length) {
    const char = value[index];
    if (/\s/.test(char)) {
      index++;
      continue;
    }

    if (/\d|\./.test(char)) {
      const start = index;
      let dots = 0;
      while (index < value.length && /[\d.]/.test(value[index])) {
        if (value[index] === ".") dots++;
        index++;
      }
      const raw = value.slice(start, index);
      if (dots > 1 || raw === ".") throw new Error("Número inválido");
      tokens.push(Number(raw));
      continue;
    }

    if ("+-*/%".includes(char)) {
      tokens.push(char);
      index++;
      continue;
    }

    throw new Error("Carácter inválido");
  }

  return tokens;
}

function evaluateExpression(value) {
  const tokens = tokenize(value);
  let position = 0;

  function parsePrimary() {
    if (position >= tokens.length || typeof tokens[position] !== "number") {
      throw new Error("Falta un número");
    }
    return tokens[position++];
  }

  function parseUnary() {
    if (tokens[position] === "+") {
      position++;
      return parseUnary();
    }
    if (tokens[position] === "-") {
      position++;
      return -parseUnary();
    }

    let number = parsePrimary();
    while (tokens[position] === "%") {
      number /= 100;
      position++;
    }
    return number;
  }

  function parseTerm() {
    let value = parseUnary();
    while (tokens[position] === "*" || tokens[position] === "/") {
      const operator = tokens[position++];
      const right = parseUnary();
      if (operator === "/" && right === 0) throw new Error("División entre cero");
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  }

  function parseExpression() {
    let value = parseTerm();
    while (tokens[position] === "+" || tokens[position] === "-") {
      const operator = tokens[position++];
      const right = parseTerm();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }

  if (!tokens.length) throw new Error("Operación vacía");
  const answer = parseExpression();
  if (position !== tokens.length || !Number.isFinite(answer)) {
    throw new Error("Operación inválida");
  }
  return answer;
}

function resetError() {
  if (hasError) {
    expression = "";
    hasError = false;
    justCalculated = false;
  }
}

function enterDigit(digit) {
  resetError();
  if (justCalculated) {
    expression = "";
    justCalculated = false;
  }

  if (expression.endsWith("%")) {
    expression += `*${digit}`;
    updateDisplay();
    return;
  }

  const start = currentNumberStart(expression);
  const current = expression.slice(start);
  if (current === "0") {
    expression = expression.slice(0, start) + digit;
  } else {
    expression += digit;
  }
  updateDisplay();
}

function enterDecimal() {
  resetError();
  if (justCalculated) {
    expression = "";
    justCalculated = false;
  }

  if (expression.endsWith("%")) {
    expression += "*0.";
    updateDisplay();
    return;
  }

  const start = currentNumberStart(expression);
  const current = expression.slice(start);
  if (current.includes("%")) return;
  if (!current.includes(".")) expression += current ? "." : "0.";
  updateDisplay();
}

function enterOperator(operator) {
  resetError();
  if (justCalculated) justCalculated = false;

  if (!expression) {
    if (operator === "-") expression = "-";
    updateDisplay();
    return;
  }

  const last = expression[expression.length - 1];
  if (/[+\-*/]/.test(last)) {
    const beforeLast = expression[expression.length - 2];
    const lastIsUnaryMinus = last === "-" && (expression.length === 1 || /[+\-*/]/.test(beforeLast));
    if (operator === "-" && !lastIsUnaryMinus) {
      expression += "-";
    } else if (lastIsUnaryMinus) {
      if (expression.length === 1) {
        expression = operator === "-" ? "-" : "";
      } else {
        expression = expression.slice(0, -2) + operator;
      }
    } else {
      expression = expression.slice(0, -1) + operator;
    }
  } else {
    expression += operator;
  }
  updateDisplay();
}

function enterPercent() {
  resetError();
  if (justCalculated) justCalculated = false;
  if (expression && /\d$/.test(expression)) expression += "%";
  updateDisplay();
}

function deleteLast() {
  if (hasError) {
    expression = "";
    hasError = false;
  } else {
    expression = expression.slice(0, -1);
  }
  justCalculated = false;
  updateDisplay();
}

function clearAll() {
  expression = "";
  justCalculated = false;
  hasError = false;
  updateDisplay();
}

function renderHistory() {
  historyList.replaceChildren();
  if (!history.length) {
    const empty = document.createElement("li");
    empty.className = "history-empty";
    empty.textContent = "Aún no hay operaciones";
    historyList.append(empty);
    return;
  }

  history.forEach((item) => {
    const entry = document.createElement("li");
    entry.className = "history-item";
    const operation = document.createElement("div");
    operation.className = "history-operation";
    operation.textContent = `${prettyExpression(item.expression)} =`;
    const answer = document.createElement("div");
    answer.className = "history-answer";
    answer.textContent = item.result;
    entry.append(operation, answer);
    historyList.append(entry);
  });
}

function calculate() {
  if (!expression || /[+\-*/.]$/.test(expression)) return;
  try {
    const original = expression;
    const answer = formatNumber(evaluateExpression(expression));
    history.unshift({ expression: original, result: answer });
    if (history.length > MAX_HISTORY) history.pop();
    renderHistory();
    expression = answer;
    justCalculated = true;
    hasError = false;
    updateDisplay();
  } catch {
    hasError = true;
    justCalculated = false;
    updateDisplay();
  }
}

calculator.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.number !== undefined) enterDigit(button.dataset.number);
  else if (button.dataset.operator) enterOperator(button.dataset.operator);
  else if (button.dataset.action === "decimal") enterDecimal();
  else if (button.dataset.action === "percent") enterPercent();
  else if (button.dataset.action === "delete") deleteLast();
  else if (button.dataset.action === "clear") clearAll();
  else if (button.dataset.action === "equals") calculate();
});

document.getElementById("clear-history").addEventListener("click", () => {
  history.length = 0;
  renderHistory();
});

document.addEventListener("keydown", (event) => {
  if (/^\d$/.test(event.key)) {
    enterDigit(event.key);
  } else if (event.key === ".") {
    enterDecimal();
  } else if (["+", "-", "*", "/"].includes(event.key)) {
    enterOperator(event.key);
  } else if (event.key === "%") {
    enterPercent();
  } else if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    calculate();
  } else if (event.key === "Backspace") {
    event.preventDefault();
    deleteLast();
  } else if (event.key === "Escape" || event.key === "Delete") {
    clearAll();
  }
});

updateDisplay();
renderHistory();
