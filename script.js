const workouts = {
  A: {
    title: "SEGUNDA — A",
    focus: "Ênfase: Quadríceps, glúteos, panturrilhas, ombros e abdômen",
    items: [
      ["Agachamento no Smith",3,"8–10"],["Leg press",3,"10–12"],
      ["Cadeira extensora",2,"12–15"],["Elevação pélvica",3,"8–12"],
      ["Abdutora",2,"12–15"],["Panturrilha sentada",3,"12–15"],
      ["Elevação lateral",2,"12–15"],["Crunch na polia",2,"10–15"]
    ]
  },
  B: {
    title: "QUARTA — B",
    focus: "Ênfase: Costas em prioridade; peito, ombros, bíceps e tríceps",
    items: [
      ["Puxada pela frente",3,"8–12"],["Remada baixa",3,"8–12"],
      ["Supino inclinado com halteres",3,"8–12"],
      ["Crucifixo com halteres",2,"10–12"],["Desenvolvimento com halteres",2,"10–12"],
      ["Voador invertido",2,"12–15"],["Rosca alternada",3,"10–12"],
      ["Rosca martelo",2,"10–12"],["Tríceps na corda",3,"10–12"],
      ["Tríceps francês",2,"10–12"]
    ]
  },
  C: {
    title: "SEXTA — C",
    focus: "Ênfase: Posterior, glúteos, costas, panturrilhas e abdômen",
    items: [
      ["Stiff",3,"8–10"],["Mesa flexora",3,"10–15"],
      ["Agachamento búlgaro",2,"8–10 por perna"],["Agachamento sumô",2,"10–12"],
      ["Coice na máquina",2,"12–15"],["Panturrilha em pé",3,"12–15"],
      ["Remada unilateral com halter",2,"10–12"],["Abdominal infra",2,"10–15"],["Prancha",2,"20–40 segundos"]
    ]
  }
};

const $ = id => document.getElementById(id);
let toastTimeout;
function showToast(message) {
  const toast = $("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2100);
}
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const keyFor = day => `meuTreino_${todayKey()}_${day}`;
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// Update existing local records without assigning old checks/loads to the wrong exercise.
const previousIndexes = {
  A: [0,1,2,3,4,5,7],
  B: [0,1,null,2,3,null,5,6,7,8,9],
  C: [0,1,2,3,4,5,7,8]
};
function migrateRecords() {
  Object.keys(localStorage).filter(key => /^meuTreino_\d{4}-\d{2}-\d{2}_[ABC]$/.test(key)).forEach(key => {
    const old = read(key, null);
    if (!old || old.planVersion === 2) return;
    const day = key.slice(-1);
    const map = previousIndexes[day];
    const next = { ...old, sets: {}, weights: {}, planVersion: 2 };
    Object.entries(old.sets || {}).forEach(([setKey, value]) => {
      const [i, set] = setKey.split("-").map(Number);
      const index = map[i];
      if (index != null && set >= 0 && set < workouts[day].items[index][1]) next.sets[`${index}-${set}`] = value;
    });
    Object.entries(old.weights || {}).forEach(([i, value]) => {
      if (map[i] != null) next.weights[map[i]] = value;
    });
    // Keep the old record, including exercises moved to another day.
    if (!localStorage.getItem(`meuTreino_legacy_${key}`)) write(`meuTreino_legacy_${key}`, old);
    write(key, next);
  });
}
migrateRecords();

let selectedDay = "A";
let timerInterval = null;
let remaining = 60;

function currentData() {
  return read(keyFor(selectedDay), { sets:{}, weights:{}, notes:"", planVersion:2 });
}
function saveCurrent(data) { write(keyFor(selectedDay), { ...data, planVersion:2 }); }

function renderWorkout() {
  const workout = workouts[selectedDay];
  const data = currentData();
  $("workoutTitle").textContent = workout.title;
  $("focus").textContent = workout.focus;
  $("exerciseTotal").textContent = `${workout.items.length} exercícios`;
  $("notes").value = data.notes || "";

  $("exerciseList").innerHTML = workout.items.map((item, index) => {
    const [name, sets, reps] = item;
    const completed = Array.from({length:sets}, (_, s) => !!data.sets[`${index}-${s}`]).filter(Boolean).length;
    const setChecks = Array.from({length:sets}, (_, s) => {
      const checked = !!data.sets[`${index}-${s}`];
      return `<label class="set-check ${checked ? "checked" : ""}">
        <input type="checkbox" data-set="${index}-${s}" ${checked ? "checked" : ""}>
        Série ${s+1}
      </label>`;
    }).join("");
    const safeName = name.replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const safeWeight = String(data.weights[index] || "").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
    return `<article class="exercise ${completed===sets ? "done" : ""}">
      <div class="exercise-top">
        <span class="exercise-number">${index+1}</span>
        <div><div class="exercise-title">${safeName}</div>
        <div class="exercise-meta">${sets} séries · ${reps}${reps.includes("segundos") ? "" : " repetições"}</div></div>
      </div>
      <div class="sets">${setChecks}</div>
      <label class="load-row">Carga usada <input type="text" inputmode="decimal" placeholder="Ex.: 20 kg" data-weight="${index}" value="${safeWeight}"></label>
    </article>`;
  }).join("");

  document.querySelectorAll("[data-set]").forEach(input => {
    input.addEventListener("change", event => {
      const data = currentData();
      data.sets[event.target.dataset.set] = event.target.checked;
      saveCurrent(data);
      renderWorkout();
      updateStats();
      if (event.target.checked) showToast("Série concluída! Continue assim 💜");
    });
  });
  document.querySelectorAll("[data-weight]").forEach(input => {
    input.addEventListener("input", event => {
      const data = currentData();
      data.weights[event.target.dataset.weight] = event.target.value;
      saveCurrent(data);
    });
  });
  document.querySelectorAll(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.day === selectedDay));
  updateProgress();
}
function countCompleted(workout, data) {
  return workout.items.reduce((sum, item, i) => sum +
    Array.from({length:item[1]}, (_, j) => Boolean(data.sets[`${i}-${j}`])).filter(Boolean).length, 0);
}
function updateProgress() {
  const workout = workouts[selectedDay];
  const data = currentData();
  const total = workout.items.reduce((sum, item) => sum + item[1], 0);
  const completed = countCompleted(workout, data);
  const percent = total ? Math.round(completed / total * 100) : 0;
  $("progressText").textContent = `${percent}%`;
  $("progressBar").style.width = `${percent}%`;
  $("exerciseCount").textContent = `${completed}/${total}`;
}
function updateStats() {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay()+6)%7));
  const doneKeys = Object.keys(localStorage).filter(k => /^meuTreino_done_\d{4}-\d{2}-\d{2}_[ABC]$/.test(k) && localStorage.getItem(k) === "true");
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  monday.setHours(0,0,0,0);
  sunday.setHours(23,59,59,999);
  const completedDays = new Set(doneKeys.filter(key => {
    const date = new Date(`${key.split("_")[2]}T12:00:00`);
    return date >= monday && date <= sunday;
  }).map(key => key.split("_")[3]));
  $("weekCount").textContent = `${completedDays.size}/3`;
  $("totalCount").textContent = doneKeys.length;
  const history = doneKeys.sort().reverse().slice(0,5);
  $("history").innerHTML = history.length ? history.map(key => {
    const parts = key.split("_");
    const date = new Date(`${parts[2]}T12:00:00`);
    return `<div class="history-item"><span>Treino ${parts[3]}</span><b>${date.toLocaleDateString("pt-BR")}</b></div>`;
  }).join("") : '<p class="empty">Seus treinos finalizados aparecerão aqui.</p>';
}
function selectDay(day) {
  selectedDay = day;
  $("suggestedDay").textContent = `Treino ${day}`;
  $("saveMsg").textContent = "Marque cada série quando terminar. Seus registros ficam salvos neste aparelho.";
  renderWorkout();
}
document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => selectDay(tab.dataset.day)));

$("notes").addEventListener("input", event => {
  const data = currentData();
  data.notes = event.target.value;
  saveCurrent(data);
});

$("resetBtn").addEventListener("click", () => {
  if (!confirm("Deseja desmarcar todas as séries e apagar as cargas deste treino de hoje?")) return;
  saveCurrent({sets:{},weights:{},notes:""});
  renderWorkout();
  updateStats();
  $("saveMsg").textContent = "Marcações reiniciadas. Você pode começar novamente.";
});

$("finishBtn").addEventListener("click", () => {
  const data = currentData();
  const total = workouts[selectedDay].items.reduce((sum, item) => sum + item[1], 0);
  const done = countCompleted(workouts[selectedDay], data);
  if (done < total && !confirm(`Você concluiu ${done} de ${total} séries. Deseja registrar o treino mesmo assim?`)) return;
  localStorage.setItem(`meuTreino_done_${todayKey()}_${selectedDay}`, "true");
  $("saveMsg").textContent = "Treino registrado no histórico. Parabéns pela dedicação! 💜";
  updateStats();
  showToast("Treino registrado com sucesso! 💜");
});

function showTimer() {
  $("timer").textContent = `${String(Math.floor(remaining/60)).padStart(2,"0")}:${String(remaining%60).padStart(2,"0")}`;
}
$("seconds").addEventListener("change", () => {
  remaining = Math.max(5, Math.min(600, Number($("seconds").value) || 60));
  $("seconds").value = remaining;
  showTimer();
});
$("startTimer").addEventListener("click", () => {
  if (timerInterval) return;
  if (remaining <= 0) remaining = Math.max(5, Number($("seconds").value) || 60);
  timerInterval = setInterval(() => {
    remaining--;
    showTimer();
    if (remaining <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      alert("Descanso concluído! 💜");
    }
  }, 1000);
});
$("pauseTimer").addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
});
$("resetTimer").addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
  remaining = Math.max(5, Number($("seconds").value) || 60);
  showTimer();
});

const dateNow = new Date();
$("today").textContent = dateNow.toLocaleDateString("pt-BR", {weekday:"long", day:"2-digit", month:"long"});
const weekday = dateNow.getDay();
const suggested = weekday === 3 ? "B" : weekday === 5 ? "C" : "A";
selectDay(suggested);
updateStats();
showTimer();
