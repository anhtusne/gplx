(function () {
  const STORAGE_WRONG_KEY = "csgt_600_wrong_ids_v1";
  const STORAGE_PROGRESS_KEY = "csgt_600_progress_v1";

  const modeSelect = document.getElementById("modeSelect");
  const newRandomBtn = document.getElementById("newRandomBtn");
  const timerBox = document.getElementById("timerBox");
  const timerDisplay = document.getElementById("timerDisplay");
  const toggleTimerBtn = document.getElementById("toggleTimerBtn");
  const resetBtn = document.getElementById("resetBtn");
  const finishBtn = document.getElementById("finishBtn");

  const currentPosEl = document.getElementById("currentPos");
  const totalPosEl = document.getElementById("totalPos");
  const correctCountEl = document.getElementById("correctCount");
  const wrongCountEl = document.getElementById("wrongCount");
  const savedWrongPill = document.getElementById("savedWrongPill");
  const savedWrongCountEl = document.getElementById("savedWrongCount");

  const questionCategoryEl = document.getElementById("questionCategory");
  const questionIdBadgeEl = document.getElementById("questionIdBadge");
  const questionTextEl = document.getElementById("questionText");
  const questionMediaEl = document.getElementById("questionMedia");
  const questionImgEl = document.getElementById("questionImg");
  const optionsListEl = document.getElementById("optionsList");
  const explanationBoxEl = document.getElementById("explanationBox");
  const explanationHeaderEl = document.getElementById("explanationHeader");
  const explanationTextEl = document.getElementById("explanationText");
  const emptyStateEl = document.getElementById("emptyState");
  const backTo600Btn = document.getElementById("backTo600Btn");

  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");

  const sidebarTitleEl = document.getElementById("sidebarTitle");
  const sidebarRuleEl = document.getElementById("sidebarRule");
  const jumpInput = document.getElementById("jumpInput");
  const jumpBtn = document.getElementById("jumpBtn");
  const filterChips = document.querySelectorAll(".chip");
  const questionGridEl = document.getElementById("questionGrid");
  const redoWrongBtn = document.getElementById("redoWrongBtn");
  const clearWrongBtn = document.getElementById("clearWrongBtn");

  const resultModal = document.getElementById("resultModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const resultVerdictEl = document.getElementById("resultVerdict");
  const resultSubtitleEl = document.getElementById("resultSubtitle");
  const resCorrectEl = document.getElementById("resCorrect");
  const resWrongEl = document.getElementById("resWrong");
  const resUnansweredEl = document.getElementById("resUnanswered");
  const resSavedWrongEl = document.getElementById("resSavedWrong");
  const resultWrongListEl = document.getElementById("resultWrongList");
  const modalRedoWrongBtn = document.getElementById("modalRedoWrongBtn");
  const modalReviewBtn = document.getElementById("modalReviewBtn");
  const modalRetryBtn = document.getElementById("modalRetryBtn");

  const byId = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));

  let currentMode = "all600";
  let activeQuestions = [];
  let currentIndex = 0;
  let userAnswers = {}; // { [questionId]: chosenOptionIndex }
  let savedWrongIds = loadWrongIds();
  let gridFilter = "all";

  let timerId = null;
  let remainingSeconds = 20 * 60;
  let timerPaused = false;

  function loadWrongIds() {
    try {
      const raw = localStorage.getItem(STORAGE_WRONG_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  function saveWrongIds() {
    try {
      localStorage.setItem(STORAGE_WRONG_KEY, JSON.stringify([...savedWrongIds]));
    } catch {
      // ignore storage errors
    }
    updateWrongBankUI();
  }

  function load600Progress() {
    try {
      const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function save600Progress() {
    if (currentMode !== "all600") return;
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(userAnswers));
    } catch {
      // ignore
    }
  }

  function sampleFromRange(minId, maxId, count) {
    const pool = ALL_QUESTIONS.filter((q) => q.id >= minId && q.id <= maxId);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }

  function generateRandom30() {
    // Cơ cấu 30 câu chuẩn B1 theo 6 chương
    return [
      ...sampleFromRange(1, 180, 9),
      ...sampleFromRange(181, 205, 1),
      ...sampleFromRange(206, 263, 2),
      ...sampleFromRange(264, 300, 1),
      ...sampleFromRange(301, 485, 9),
      ...sampleFromRange(486, 600, 8)
    ];
  }

  function init() {
    modeSelect.addEventListener("change", () => setMode(modeSelect.value));
    newRandomBtn.addEventListener("click", () => setMode("random30"));
    toggleTimerBtn.addEventListener("click", toggleTimer);
    resetBtn.addEventListener("click", handleReset);
    finishBtn.addEventListener("click", showResultModal);

    prevBtn.addEventListener("click", () => goToIndex(currentIndex - 1));
    nextBtn.addEventListener("click", () => goToIndex(currentIndex + 1));

    savedWrongPill.addEventListener("click", () => setMode("wrongBank"));
    savedWrongPill.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") setMode("wrongBank");
    });
    redoWrongBtn.addEventListener("click", () => setMode("wrongBank"));
    backTo600Btn.addEventListener("click", () => setMode("all600"));

    clearWrongBtn.addEventListener("click", () => {
      savedWrongIds.clear();
      saveWrongIds();
      if (currentMode === "wrongBank") {
        setMode("wrongBank");
      }
    });

    jumpBtn.addEventListener("click", handleJump);
    jumpInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleJump();
    });

    filterChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        filterChips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        gridFilter = chip.dataset.filter;
        renderGrid();
      });
    });

    closeModalBtn.addEventListener("click", hideResultModal);
    modalReviewBtn.addEventListener("click", hideResultModal);
    modalRetryBtn.addEventListener("click", () => {
      hideResultModal();
      handleReset();
    });
    modalRedoWrongBtn.addEventListener("click", () => {
      hideResultModal();
      setMode("wrongBank");
    });
    resultModal.addEventListener("click", (e) => {
      if (e.target === resultModal) hideResultModal();
    });

    document.addEventListener("keydown", handleKeyDown);

    updateWrongBankUI();
    setMode("all600");
  }

  function setMode(mode) {
    currentMode = mode;
    modeSelect.value = mode;
    currentIndex = 0;
    stopTimer();

    if (mode === "all600") {
      activeQuestions = ALL_QUESTIONS.slice();
      userAnswers = load600Progress();
      sidebarTitleEl.textContent = "Bộ 600 câu hỏi";
      sidebarRuleEl.textContent = "Tự động lưu tiến độ";
      newRandomBtn.hidden = true;
      timerBox.hidden = true;
    } else if (mode === "random30") {
      activeQuestions = generateRandom30();
      userAnswers = {};
      sidebarTitleEl.textContent = "Đề ngẫu nhiên 30 câu";
      sidebarRuleEl.textContent = "Đạt: ≥ 27/30";
      newRandomBtn.hidden = false;
      timerBox.hidden = false;
      startTimer(20 * 60);
    } else if (mode === "wrongBank") {
      const ids = [...savedWrongIds].sort((a, b) => a - b);
      activeQuestions = ids.map((id) => byId.get(id)).filter(Boolean);
      userAnswers = {};
      sidebarTitleEl.textContent = "Làm lại câu sai";
      sidebarRuleEl.textContent = `${activeQuestions.length} câu`;
      newRandomBtn.hidden = true;
      timerBox.hidden = true;
    } else {
      const ranges = {
        ch1: [1, 180, "Chương I (180 câu)"],
        ch2: [181, 205, "Chương II (25 câu)"],
        ch3: [206, 263, "Chương III (58 câu)"],
        ch4: [264, 300, "Chương IV (37 câu)"],
        ch5: [301, 485, "Chương V (185 câu)"],
        ch6: [486, 600, "Chương VI (115 câu)"]
      };
      const [minId, maxId, label] = ranges[mode];
      activeQuestions = ALL_QUESTIONS.filter((q) => q.id >= minId && q.id <= maxId);
      userAnswers = {};
      sidebarTitleEl.textContent = label;
      sidebarRuleEl.textContent = `Câu ${minId}–${maxId}`;
      newRandomBtn.hidden = true;
      timerBox.hidden = true;
    }

    renderGrid();
    renderQuestion();
    updateStats();
  }

  function handleReset() {
    if (currentMode === "all600") {
      userAnswers = {};
      save600Progress();
      currentIndex = 0;
      renderGrid();
      renderQuestion();
      updateStats();
    } else {
      setMode(currentMode);
    }
  }

  function startTimer(seconds) {
    remainingSeconds = seconds;
    timerPaused = false;
    toggleTimerBtn.textContent = "⏸";
    updateTimerDisplay();
    timerId = setInterval(() => {
      if (timerPaused) return;
      if (remainingSeconds > 0) {
        remainingSeconds--;
        updateTimerDisplay();
        if (remainingSeconds === 0) {
          stopTimer();
          showResultModal();
        }
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function toggleTimer() {
    timerPaused = !timerPaused;
    toggleTimerBtn.textContent = timerPaused ? "▶" : "⏸";
  }

  function updateTimerDisplay() {
    const m = Math.floor(remainingSeconds / 60);
    const s = remainingSeconds % 60;
    timerDisplay.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    timerBox.classList.toggle("low-time", remainingSeconds <= 120 && remainingSeconds > 0);
  }

  function renderQuestion() {
    if (activeQuestions.length === 0) {
      questionCategoryEl.textContent = "Kho câu sai";
      questionIdBadgeEl.textContent = "0 câu";
      questionTextEl.hidden = true;
      questionMediaEl.hidden = true;
      optionsListEl.innerHTML = "";
      explanationBoxEl.hidden = true;
      emptyStateEl.hidden = false;
      currentPosEl.textContent = 0;
      totalPosEl.textContent = 0;
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      return;
    }

    emptyStateEl.hidden = true;
    questionTextEl.hidden = false;

    const q = activeQuestions[currentIndex];
    const chosen = userAnswers[q.id];
    const isAnswered = chosen !== undefined;

    currentPosEl.textContent = currentIndex + 1;
    totalPosEl.textContent = activeQuestions.length;

    questionCategoryEl.textContent = q.category;
    questionIdBadgeEl.textContent = `Câu ${q.id} / 600`;
    questionTextEl.textContent = `Câu ${q.id}: ${q.text}`;

    if (q.image) {
      questionImgEl.src = q.image;
      questionMediaEl.hidden = false;
    } else {
      questionImgEl.src = "";
      questionMediaEl.hidden = true;
    }

    optionsListEl.innerHTML = "";
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.disabled = isAnswered;

      const keySpan = document.createElement("span");
      keySpan.className = "option-key";
      keySpan.textContent = idx + 1;

      const labelSpan = document.createElement("span");
      labelSpan.className = "option-label";
      labelSpan.textContent = optText;

      const statusSpan = document.createElement("span");
      statusSpan.className = "option-status";

      if (isAnswered) {
        if (idx === q.answer) {
          btn.classList.add("is-correct");
          statusSpan.textContent = "✓ Đúng";
        } else if (idx === chosen) {
          btn.classList.add("is-wrong");
          statusSpan.textContent = "✕ Sai";
        }
      }

      btn.appendChild(keySpan);
      btn.appendChild(labelSpan);
      btn.appendChild(statusSpan);

      btn.addEventListener("click", () => selectAnswer(idx));
      optionsListEl.appendChild(btn);
    });

    if (isAnswered) {
      const isCorrect = chosen === q.answer;
      explanationBoxEl.hidden = false;
      explanationBoxEl.className = `explanation-box ${isCorrect ? "correct" : "wrong"}`;
      if (isCorrect && currentMode === "wrongBank") {
        explanationHeaderEl.textContent = "✓ Chính xác! (Đã gỡ khỏi danh sách câu sai)";
      } else {
        explanationHeaderEl.textContent = isCorrect
          ? "✓ Chính xác!"
          : `✕ Chưa đúng — Đáp án đúng là ý số ${q.answer + 1}`;
      }
      explanationTextEl.textContent = `Đáp án đúng: "${q.options[q.answer]}"`;
    } else {
      explanationBoxEl.hidden = true;
    }

    prevBtn.disabled = currentIndex === 0;
    nextBtn.disabled = currentIndex === activeQuestions.length - 1;
    updateGridActive();
  }

  function selectAnswer(optionIndex) {
    if (activeQuestions.length === 0) return;
    const q = activeQuestions[currentIndex];
    if (userAnswers[q.id] !== undefined) return;

    userAnswers[q.id] = optionIndex;
    save600Progress();

    if (optionIndex === q.answer) {
      if (currentMode === "wrongBank" && savedWrongIds.has(q.id)) {
        savedWrongIds.delete(q.id);
        saveWrongIds();
      }
    } else {
      savedWrongIds.add(q.id);
      saveWrongIds();
    }

    renderQuestion();
    renderGrid();
    updateStats();
  }

  function goToIndex(idx) {
    if (idx < 0 || idx >= activeQuestions.length) return;
    currentIndex = idx;
    renderQuestion();
  }

  function handleJump() {
    const num = Number(jumpInput.value);
    if (!num) return;
    const foundIdx = activeQuestions.findIndex((q) => q.id === num);
    if (foundIdx !== -1) {
      goToIndex(foundIdx);
      const activeBtn = questionGridEl.querySelector(".grid-btn.is-current");
      if (activeBtn) activeBtn.scrollIntoView({ block: "nearest" });
    }
  }

  function renderGrid() {
    questionGridEl.innerHTML = "";
    activeQuestions.forEach((q, idx) => {
      const chosen = userAnswers[q.id];
      const isAnswered = chosen !== undefined;
      const isWrong = isAnswered && chosen !== q.answer;

      if (gridFilter === "unanswered" && isAnswered) return;
      if (gridFilter === "wrong" && !isWrong) return;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "grid-btn";
      btn.dataset.idx = idx;
      btn.textContent = q.id;

      if (idx === currentIndex) btn.classList.add("is-current");
      if (isAnswered) {
        btn.classList.add(chosen === q.answer ? "is-correct" : "is-wrong");
      }

      btn.addEventListener("click", () => goToIndex(idx));
      questionGridEl.appendChild(btn);
    });
  }

  function updateGridActive() {
    const buttons = questionGridEl.querySelectorAll(".grid-btn");
    buttons.forEach((btn) => {
      btn.classList.toggle("is-current", Number(btn.dataset.idx) === currentIndex);
    });
  }

  function getStats() {
    let correct = 0;
    let wrong = 0;
    const wrongItems = [];

    activeQuestions.forEach((q, idx) => {
      const chosen = userAnswers[q.id];
      if (chosen === undefined) return;
      if (chosen === q.answer) {
        correct++;
      } else {
        wrong++;
        wrongItems.push({ q, idx });
      }
    });

    return {
      correct,
      wrong,
      unanswered: activeQuestions.length - correct - wrong,
      wrongItems
    };
  }

  function updateStats() {
    const { correct, wrong } = getStats();
    correctCountEl.textContent = correct;
    wrongCountEl.textContent = wrong;
  }

  function updateWrongBankUI() {
    const count = savedWrongIds.size;
    savedWrongCountEl.textContent = count;
    redoWrongBtn.disabled = count === 0;
    redoWrongBtn.textContent = `🔁 Làm lại câu sai (${count})`;
    clearWrongBtn.hidden = count === 0;

    const wrongOpt = modeSelect.querySelector('option[value="wrongBank"]');
    if (wrongOpt) {
      wrongOpt.textContent = `Làm lại các câu đã sai (${count})`;
    }
  }

  function showResultModal() {
    const { correct, wrong, unanswered, wrongItems } = getStats();
    const total = activeQuestions.length;

    if (currentMode === "random30") {
      const passed = correct >= 27;
      resultVerdictEl.textContent = passed ? "✓ ĐẠT YÊU CẦU (≥ 27/30)" : "✕ CHƯA ĐẠT";
      resultVerdictEl.className = `result-verdict ${passed ? "pass" : "fail"}`;
      resultSubtitleEl.textContent = passed
        ? "Chúc mừng bạn đã đạt số câu tối thiểu của đề thi B1!"
        : "Đề chuẩn B1 yêu cầu tối thiểu 27/30 câu đúng và không sai câu điểm liệt.";
    } else {
      resultVerdictEl.textContent = `Hoàn thành ${correct + wrong}/${total} câu`;
      resultVerdictEl.className = "result-verdict pass";
      resultSubtitleEl.textContent =
        wrong > 0
          ? `Các câu bạn làm sai đã được lưu vào Kho câu sai (${savedWrongIds.size} câu) để làm lại.`
          : "Tuyệt vời! Bạn chưa sai câu nào trong phần này.";
    }

    resCorrectEl.textContent = `${correct}/${total}`;
    resWrongEl.textContent = wrong;
    resUnansweredEl.textContent = unanswered;
    resSavedWrongEl.textContent = savedWrongIds.size;

    modalRedoWrongBtn.hidden = savedWrongIds.size === 0;

    resultWrongListEl.innerHTML = "";
    if (wrongItems.length > 0) {
      const heading = document.createElement("p");
      heading.style.fontWeight = "700";
      heading.style.margin = "0 0 8px";
      heading.textContent = "Các câu vừa làm sai (bấm để xem lại):";
      resultWrongListEl.appendChild(heading);

      wrongItems.forEach(({ q, idx }) => {
        const div = document.createElement("div");
        div.className = "wrong-item";
        div.innerHTML = `<strong>Câu ${q.id}:</strong> ${q.text}`;
        div.addEventListener("click", () => {
          hideResultModal();
          goToIndex(idx);
        });
        resultWrongListEl.appendChild(div);
      });
    }

    resultModal.hidden = false;
  }

  function hideResultModal() {
    resultModal.hidden = true;
  }

  function handleKeyDown(e) {
    if (!resultModal.hidden) {
      if (e.key === "Escape") hideResultModal();
      return;
    }
    if (["SELECT", "INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
    if (activeQuestions.length === 0) return;

    if (e.key === "ArrowLeft") {
      goToIndex(currentIndex - 1);
    } else if (e.key === "ArrowRight") {
      goToIndex(currentIndex + 1);
    } else if (["1", "2", "3", "4"].includes(e.key)) {
      const optIdx = Number(e.key) - 1;
      const q = activeQuestions[currentIndex];
      if (optIdx < q.options.length) {
        selectAnswer(optIdx);
      }
    }
  }

  init();
})();
