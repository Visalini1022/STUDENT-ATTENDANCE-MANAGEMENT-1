const STORAGE_KEY = "classtrack-students-v1";

const form = document.querySelector("#add-student-form");
const nameInput = document.querySelector("#student-name");
const registerInput = document.querySelector("#register-number");
const dateInput = document.querySelector("#attendance-date");
const studentList = document.querySelector("#student-list");
const emptyState = document.querySelector("#empty-state");
const formMessage = document.querySelector("#form-message");

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function readStudents() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const students = JSON.parse(stored);
    if (!Array.isArray(students)) throw new Error("Stored student data is not a list.");

    return students.filter((student) =>
      student &&
      typeof student.id === "string" &&
      typeof student.name === "string" &&
      typeof student.registerNumber === "string" &&
      student.attendance &&
      typeof student.attendance === "object"
    );
  } catch (error) {
    console.error("Could not load student records:", error);
    formMessage.textContent = "Saved records could not be loaded. Check browser storage and refresh.";
    return [];
  }
}

let students = readStudents();

function saveStudents() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    formMessage.textContent = "";
    return true;
  } catch (error) {
    console.error("Could not save student records:", error);
    formMessage.textContent = "Changes could not be saved. Check that browser storage is available.";
    return false;
  }
}

function attendanceRate(student) {
  const marks = Object.values(student.attendance).filter(
    (status) => status === "Present" || status === "Absent"
  );
  if (marks.length === 0) return 0;
  return Math.round((marks.filter((status) => status === "Present").length / marks.length) * 100);
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function createAttendanceButton(student, status, selectedDate) {
  const button = makeElement("button", "attendance-button", status);
  button.type = "button";
  button.dataset.studentId = student.id;
  button.dataset.status = status;
  button.dataset.date = selectedDate;
  button.setAttribute("aria-pressed", String(student.attendance[selectedDate] === status));
  if (student.attendance[selectedDate] === status) {
    button.classList.add(status === "Present" ? "is-present" : "is-absent");
  }
  return button;
}

function render() {
  const selectedDate = dateInput.value;
  const presentToday = students.filter((student) => student.attendance[selectedDate] === "Present").length;
  const absentToday = students.filter((student) => student.attendance[selectedDate] === "Absent").length;
  const markedToday = presentToday + absentToday;
  const overallMarks = students.reduce((total, student) => {
    return total + Object.values(student.attendance).filter(
      (status) => status === "Present" || status === "Absent"
    ).length;
  }, 0);
  const overallPresent = students.reduce((total, student) => {
    return total + Object.values(student.attendance).filter((status) => status === "Present").length;
  }, 0);

  document.querySelector("#total-students").textContent = String(students.length);
  document.querySelector("#present-count").textContent = String(presentToday);
  document.querySelector("#absent-count").textContent = String(absentToday);
  document.querySelector("#class-rate").textContent = `${students.length ? Math.round((presentToday / students.length) * 100) : 0}%`;
  document.querySelector("#overall-rate").textContent = `${overallMarks ? Math.round((overallPresent / overallMarks) * 100) : 0}%`;
  document.querySelector("#selected-date-label").textContent = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  const reportSummary = students.length === 0
    ? "Your attendance report will appear here once you start marking students."
    : `${presentToday} present and ${absentToday} absent on the selected date. ${markedToday} of ${students.length} students marked today, across ${overallMarks} total attendance entries.`;
  document.querySelector("#report-summary").textContent = reportSummary;

  studentList.replaceChildren();
  emptyState.hidden = students.length > 0;

  for (const student of students) {
    const row = document.createElement("tr");
    const studentCell = document.createElement("td");
    const studentIdentity = makeElement("div", "student-cell");
    const initials = student.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("");
    studentIdentity.append(
      makeElement("span", "avatar", initials),
      makeElement("span", "", student.name)
    );
    studentCell.append(studentIdentity);

    const registerCell = makeElement("td", "register-number", student.registerNumber);
    const status = student.attendance[selectedDate];
    const statusClass = status === "Present" ? "status-present" : status === "Absent" ? "status-absent" : "status-unmarked";
    const attendanceCell = document.createElement("td");
    attendanceCell.append(makeElement("span", `status-pill ${statusClass}`, status || "Not marked"));

    const rateCell = makeElement("td", "rate-cell", `${attendanceRate(student)}%`);
    const actionsCell = document.createElement("td");
    const actions = makeElement("div", "attendance-actions");
    actions.append(
      createAttendanceButton(student, "Present", selectedDate),
      createAttendanceButton(student, "Absent", selectedDate)
    );
    actionsCell.append(actions);
    row.append(studentCell, registerCell, attendanceCell, rateCell, actionsCell);
    studentList.append(row);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const registerNumber = registerInput.value.trim();

  if (!name || !registerNumber) {
    formMessage.textContent = "Enter both a student name and register number.";
    return;
  }
  if (students.some((student) => student.registerNumber.toLowerCase() === registerNumber.toLowerCase())) {
    formMessage.textContent = "A student with that register number is already in the class.";
    registerInput.focus();
    return;
  }

  students.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    registerNumber,
    attendance: {}
  });
  saveStudents();
  form.reset();
  nameInput.focus();
  render();
});

studentList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-student-id]");
  if (!button) return;

  const student = students.find((item) => item.id === button.dataset.studentId);
  if (!student) return;
  student.attendance[button.dataset.date] = button.dataset.status;
  saveStudents();
  render();
});

dateInput.addEventListener("change", render);
dateInput.value = localDateString();
render();