document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);
  const STORAGE = "shieldly_demo_data";
  const PROFILE_NAME = "shieldly_user_name";
  const PROFILE_AGE = "shieldly_user_age";

  const defaultData = {
    incidents: [],
    timeline: [],
    notes: "",
    contacts: [],
    theme: "dark"
  };

  let data;
  try {
    data = { ...defaultData, ...JSON.parse(localStorage.getItem(STORAGE) || "{}") };
  } catch {
    data = { ...defaultData };
  }

  let currentIncidentId = null;
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;

  function saveData() {
    localStorage.setItem(STORAGE, JSON.stringify(data));
  }

  function toast(message) {
    const element = $("toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove("show"), 2600);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function dateText(value) {
    return new Date(value).toLocaleString();
  }

  function addTimeline(title, detail) {
    data.timeline.unshift({
      title,
      detail,
      time: new Date().toISOString()
    });
    saveData();
    renderTimeline();
  }

  // LOGIN: details are remembered, but login is required in each new tab session.
  function showLogin() {
    $("loginScreen").classList.remove("hidden");
    $("app").classList.add("hidden");
  }

  function showDashboard(name, age) {
    $("loginScreen").classList.add("hidden");
    $("app").classList.remove("hidden");

    const initial = name.trim().charAt(0).toUpperCase() || "U";
    const ageGroup = Number(age) < 18 ? "under18" : "adult";

    $("welcomeName").textContent = name;
    $("sidebarName").textContent = name;
    $("sidebarAvatar").textContent = initial;
    $("topAvatar").textContent = initial;

    $("profileAvatar").textContent = initial;
    $("profileModalName").textContent = name;
    $("profileFullName").textContent = name;
    $("profileUserAge").textContent = age + " years";

    $("profileName").value = name;
    $("profileAge").value = ageGroup;

    renderAll();
  }

  const savedName = localStorage.getItem(PROFILE_NAME);
  const savedAge = localStorage.getItem(PROFILE_AGE);

  if (savedName) $("loginName").value = savedName;
  if (savedAge) $("loginAge").value = savedAge;

  // Every fresh tab requires login; refreshing the same tab does not.
  if (sessionStorage.getItem("shieldly_session") === "active" && savedName && savedAge) {
    showDashboard(savedName, savedAge);
  } else {
    sessionStorage.removeItem("shieldly_session");
    showLogin();
  }

  $("loginForm").addEventListener("submit", event => {
    event.preventDefault();
    const name = $("loginName").value.trim();
    const age = Number($("loginAge").value);

    if (!name || !Number.isInteger(age) || age < 1 || age > 120) {
      toast("Please enter a valid name and age.");
      return;
    }

    localStorage.setItem(PROFILE_NAME, name);
    localStorage.setItem(PROFILE_AGE, String(age));
    sessionStorage.setItem("shieldly_session", "active");

    showDashboard(name, age);
    toast("Welcome to SHIELDLY, " + name + "!");
  });

  // PROFILE POPUP
  function openProfile() {
    const name = localStorage.getItem(PROFILE_NAME) || "User";
    const age = localStorage.getItem(PROFILE_AGE) || "--";
    $("profileModalName").textContent = name;
    $("profileFullName").textContent = name;
    $("profileUserAge").textContent = age === "--" ? "--" : age + " years";
    $("profileModal").classList.add("show");
  }

  $("topAvatar").addEventListener("click", openProfile);
  $("sidebarProfile").addEventListener("click", openProfile);
  $("closeProfile").addEventListener("click", () => $("profileModal").classList.remove("show"));

  $("profileModal").addEventListener("click", event => {
    if (event.target === $("profileModal")) $("profileModal").classList.remove("show");
  });

  $("logoutButton").addEventListener("click", () => {
    sessionStorage.removeItem("shieldly_session");
    $("profileModal").classList.remove("show");
    $("loginName").value = localStorage.getItem(PROFILE_NAME) || "";
    $("loginAge").value = localStorage.getItem(PROFILE_AGE) || "";
    showLogin();
    toast("You have logged out.");
  });

  // NAVIGATION
  const pageTitles = {
    overview: "Overview",
    report: "Report Incident",
    analysis: "Threat Analysis",
    timeline: "Incident Timeline",
    notes: "Notes & Evidence",
    linkchecker: "Link Checker",
    quiz: "Phishing Quiz",
    contacts: "Trusted Contacts",
    settings: "Settings"
  };

  function navigate(page) {
    document.querySelectorAll(".page").forEach(section => section.classList.remove("active"));
    document.querySelectorAll(".nav-link").forEach(button => button.classList.remove("active"));

    const target = $(page);
    if (!target) return;

    target.classList.add("active");
    document.querySelectorAll(`[data-page="${page}"]`).forEach(button => {
      if (button.classList.contains("nav-link")) button.classList.add("active");
    });

    $("pageTitle").textContent = pageTitles[page] || "SHIELDLY";

    if (page === "analysis") renderAnalysis();
    if (page === "timeline") renderTimeline();
    if (page === "contacts") renderContacts();
    if (page === "quiz") renderQuiz();
  }

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => navigate(button.dataset.page));
  });

  // INCIDENT RESPONSE GUIDANCE
  function getTasks(category) {
    const tasks = {
      "Phishing / Email Scam": [
        "Do not click further links or download attachments.",
        "Do not reply or share passwords, OTPs or financial details.",
        "If you entered account details, tell a trusted adult and contact the relevant service through its official app or website.",
        "Report the message using the email or platform's built-in reporting option.",
        "Keep a record of the message without forwarding it to others."
      ],
      "Account Compromise": [
        "Use the official app or website to review account security.",
        "Change the affected password from a trusted device if you can safely access the account.",
        "Enable multi-factor authentication where available.",
        "Review active sessions and sign out unfamiliar devices.",
        "Contact the service's official support if you cannot regain control."
      ],
      "Financial Fraud": [
        "Do not send additional money or share verification codes.",
        "Tell a trusted adult or appropriate support person.",
        "Contact your bank or payment provider using its official channel.",
        "Save transaction references and relevant messages.",
        "Use the official reporting process available in your region."
      ],
      "Cyberbullying / Harassment": [
        "Do not engage with threatening or abusive messages.",
        "Save relevant evidence securely.",
        "Use the platform's block and report features.",
        "Tell a trusted adult, counsellor or appropriate support person.",
        "Review privacy settings and who can contact you."
      ],
      "Malware": [
        "Stop interacting with suspicious files or pop-ups.",
        "Avoid signing in to important accounts on a device you suspect is affected.",
        "Ask a trusted adult or qualified IT support person for help.",
        "Use reputable security software and follow its guidance.",
        "Change important passwords from a separate trusted device if needed."
      ],
      "Ransomware": [
        "Stop using the affected device for sensitive activity.",
        "Do not attempt to negotiate or make payments on your own.",
        "Contact a trusted adult or qualified IT/security support.",
        "Preserve relevant messages and incident details.",
        "Follow professional guidance on recovery and backups."
      ]
    };

    return tasks[category] || [
      "Avoid interacting further with the suspicious activity.",
      "Secure affected accounts using official services.",
      "Record what happened and when.",
      "Contact a trusted adult or relevant support team.",
      "Monitor the affected account or device for unusual activity."
    ];
  }

  function calculateRisk(severity, category, description) {
    const severityPoints = { Low: 20, Medium: 40, High: 65, Critical: 85 };
    let score = severityPoints[severity] || 40;
    const text = description.toLowerCase();

    if (/password|otp|bank|payment|money|transferred|clicked|downloaded/.test(text)) score += 10;
    if (/account|identity|personal data|access/.test(text)) score += 5;
    if (category === "Financial Fraud" || category === "Ransomware") score += 5;

    return Math.min(100, score);
  }

  function riskLevel(score) {
    if (score >= 80) return "Critical";
    if (score >= 60) return "High";
    if (score >= 35) return "Moderate";
    return "Low";
  }

  // INCIDENT SUBMISSION
  $("incidentDate").value = new Date().toISOString().slice(0, 16);

  $("incidentForm").addEventListener("submit", event => {
    event.preventDefault();

    const title = $("incidentTitle").value.trim();
    const category = $("incidentCategory").value;
    const severity = $("incidentSeverity").value;
    const description = $("incidentDescription").value.trim();

    if (!title || !category || !description || !$("incidentDate").value) {
      toast("Please complete the required incident details.");
      return;
    }

    const score = calculateRisk(severity, category, description);
    const id = Date.now();

    const incident = {
      id,
      title,
      category,
      severity,
      description,
      affected: $("incidentAffected").value.trim(),
      date: $("incidentDate").value,
      created: new Date().toISOString(),
      score,
      level: riskLevel(score),
      tasks: getTasks(category).map(task => ({ text: task, done: false })),
      resolved: false
    };

    data.incidents.unshift(incident);
    currentIncidentId = id;
    addTimeline("Incident reported: " + title, category + " · " + incident.level + " risk");
    saveData();

    $("incidentForm").reset();
    $("incidentDate").value = new Date().toISOString().slice(0, 16);

    renderAll();
    navigate("analysis");
    toast("Incident submitted. Your response plan is ready.");
  });

  // DASHBOARD
  function renderDashboard() {
    const active = data.incidents.filter(item => !item.resolved);
    const resolved = data.incidents.filter(item => item.resolved);

    $("activeCount").textContent = active.length;
    $("resolvedCount").textContent = resolved.length;

    const health = Math.max(35, 82 - active.length * 5 + resolved.length * 2);
    $("healthScore").textContent = Math.min(100, health);
    $("healthBar").style.width = Math.min(100, health) + "%";

    const latest = data.incidents[0];

    if (latest) {
      $("riskNumber").textContent = latest.score;
      $("riskLabel").textContent = latest.level;
      $("riskDescription").textContent = latest.resolved
        ? "This incident is marked resolved."
        : "Review your response checklist for suggested next steps.";

      $("riskCircle").style.borderColor =
        latest.score >= 80 ? "#ef5b68" :
        latest.score >= 60 ? "#f4a340" :
        latest.score >= 35 ? "#2998f5" : "#26c281";
    } else {
      $("riskNumber").textContent = "--";
      $("riskLabel").textContent = "No incidents";
      $("riskDescription").textContent = "Report an incident to see its assessment.";
      $("riskCircle").style.borderColor = "#29405a";
    }

    if (!data.incidents.length) {
      $("recentIncidents").className = "empty-state";
      $("recentIncidents").textContent = "No incidents reported yet. You're ready to start.";
    } else {
      $("recentIncidents").className = "";
      $("recentIncidents").innerHTML = data.incidents.slice(0, 4).map(item => `
        <div class="incident-row">
          <div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.category)} · ${dateText(item.created)}</small></div>
          <span class="pill">${item.resolved ? "Resolved" : escapeHTML(item.level)}</span>
        </div>
      `).join("");
    }
  }

  // ANALYSIS
  function renderAnalysis() {
    const incident = data.incidents.find(item => item.id === currentIncidentId) || data.incidents[0];

    if (!incident) {
      $("analysisContent").className = "panel empty-state";
      $("analysisContent").textContent = "Submit an incident report to see its assessment here.";
      return;
    }

    $("analysisContent").className = "panel";
    $("analysisContent").innerHTML = `
      <div class="panel-heading">
        <div><span class="eyebrow">INCIDENT ASSESSMENT</span><h2>${escapeHTML(incident.title)}</h2><p>${escapeHTML(incident.category)} · Reported ${dateText(incident.created)}</p></div>
        <span class="pill">${escapeHTML(incident.level)} risk</span>
      </div>
      <div class="stats-grid">
        <div class="stat-card"><span class="muted">Risk score</span><div class="stat-number">${incident.score}<small>/100</small></div></div>
        <div class="stat-card"><span class="muted">Severity selected</span><div class="stat-number">${escapeHTML(incident.severity)}</div></div>
      </div>
      <h3>What happened?</h3>
      <p class="muted">${escapeHTML(incident.description)}</p>
      <p class="muted"><strong>Affected:</strong> ${escapeHTML(incident.affected || "Not specified")}</p>
      <div class="divider"></div>
      <h3>Recommended response checklist</h3>
      <p class="muted">Work through these steps. Ask a trusted adult or qualified support person for help when needed.</p>
      <div class="task-list">
        ${incident.tasks.map((task, index) => `
          <label class="task-item ${task.done ? "done" : ""}">
            <input type="checkbox" data-task="${index}" ${task.done ? "checked" : ""}>
            <span>${escapeHTML(task.text)}</span>
          </label>
        `).join("")}
      </div>
      <p class="muted">${incident.tasks.filter(task => task.done).length} of ${incident.tasks.length} steps completed.</p>
      <button class="${incident.resolved ? "secondary-button" : "primary-button"}" id="resolveIncident">${incident.resolved ? "Reopen incident" : "Mark incident resolved"}</button>
      <p class="disclaimer">This is a simulated, rule-based demo assessment, not a real AI diagnosis or live security scan.</p>
    `;

    $("analysisContent").querySelectorAll("[data-task]").forEach(input => {
      input.addEventListener("change", () => {
        const index = Number(input.dataset.task);
        incident.tasks[index].done = input.checked;
        saveData();
        addTimeline(input.checked ? "Response step completed" : "Response step reopened", incident.title);
        renderAnalysis();
        renderDashboard();
      });
    });

    $("resolveIncident").addEventListener("click", () => {
      incident.resolved = !incident.resolved;
      addTimeline(incident.resolved ? "Incident marked resolved" : "Incident reopened", incident.title);
      saveData();
      renderAll();
      toast(incident.resolved ? "Incident marked resolved." : "Incident reopened.");
    });
  }

  // TIMELINE
  function renderTimeline() {
    const entries = [...data.timeline];

    if (!entries.length) {
      $("timelineContent").className = "timeline-list empty-state";
      $("timelineContent").textContent = "Your incident activity will appear here.";
      return;
    }

    $("timelineContent").className = "timeline-list";
    $("timelineContent").innerHTML = entries.map(entry => `
      <div class="timeline-item">
        <strong>${escapeHTML(entry.title)}</strong>
        <p>${escapeHTML(entry.detail)}</p>
        <small>${dateText(entry.time)}</small>
      </div>
    `).join("");
  }

  // NOTES
  $("userNotes").value = data.notes || "";
  $("saveNotes").addEventListener("click", () => {
    data.notes = $("userNotes").value;
    saveData();
    addTimeline("Incident notes saved", "Notes updated in the browser.");
    toast("Your notes have been saved.");
  });

  $("evidenceFile").addEventListener("change", () => {
    const file = $("evidenceFile").files[0];
    if (!file) {
      $("fileInfo").textContent = "No file selected.";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      $("evidenceFile").value = "";
      $("fileInfo").textContent = "File is larger than 5 MB. Choose a smaller file.";
      return;
    }

    $("fileInfo").textContent = file.name + " · " + (file.size / 1024).toFixed(1) + " KB selected. Demo selection only.";
    toast("File selected. It has not been uploaded.");
  });

  // LINK CHECKER
  $("linkForm").addEventListener("submit", event => {
    event.preventDefault();
    const raw = $("urlInput").value.trim();
    let warnings = [];

    try {
      const url = new URL(raw.match(/^https?:\/\//i) ? raw : "https://" + raw);
      const host = url.hostname.toLowerCase();

      if (url.protocol !== "https:") warnings.push("The address does not use HTTPS.");
      if (url.username || url.password) warnings.push("The address contains an unusual username or password section.");
      if (host.includes("xn--")) warnings.push("The domain uses encoded characters.");
      if (host.split(".").length > 4) warnings.push("The domain has an unusually long subdomain structure.");
      if (/\d+\.\d+\.\d+\.\d+/.test(host)) warnings.push("The address uses a numeric IP address.");
      if (host.includes("-") || /\d/.test(host)) warnings.push("Check the domain carefully for lookalike spelling.");
      if (url.href.length > 120) warnings.push("The URL is unusually long.");

      const suspiciousWords = ["login", "verify", "account", "secure", "update", "password", "urgent"];
      if (suspiciousWords.some(word => url.href.toLowerCase().includes(word))) {
        warnings.push("The address contains words often used in account-warning messages. This alone does not prove fraud.");
      }

      $("linkResult").innerHTML = `
        <div class="result-box">
          <h4>${warnings.length ? "⚠ Warning signs found" : "No obvious warning signs found"}</h4>
          <p><strong>Address:</strong> ${escapeHTML(url.href)}</p>
          ${warnings.length ? warnings.map(warning => `<p>• ${escapeHTML(warning)}</p>`).join("") : "<p>Basic checks did not identify obvious warning signs. This does not mean the website is safe.</p>"}
          <p><strong>Next step:</strong> Verify the website independently using its official app or known address. Do not enter sensitive details.</p>
        </div>
      `;
    } catch {
      $("linkResult").innerHTML = `<div class="result-box"><h4>Invalid address</h4><p>Please enter a valid website address.</p></div>`;
    }
  });

  // PHISHING QUIZ
  const questions = [
    {
      q: "You receive a message saying your account will be blocked unless you click a link immediately. What should you do?",
      options: ["Click quickly", "Verify through the official app or website", "Reply with your password"],
      answer: 1,
      explanation: "Urgent threats are a common warning sign. Verify independently."
    },
    {
      q: "Someone asks you to share an OTP to receive a prize. What is safest?",
      options: ["Share it", "Ask them to send another OTP", "Never share the OTP"],
      answer: 2,
      explanation: "Never share OTPs or verification codes with another person."
    },
    {
      q: "What should you do with an unexpected attachment?",
      options: ["Open it immediately", "Check the sender and verify before opening", "Forward it to friends"],
      answer: 1,
      explanation: "Unexpected attachments can be risky. Verify the sender first."
    },
    {
      q: "A website address has a misspelled brand name. What might this indicate?",
      options: ["A possible lookalike website", "It is definitely official", "It is always harmless"],
      answer: 0,
      explanation: "Lookalike domains can be used to imitate trusted websites."
    },
    {
      q: "What is a good way to protect an online account?",
      options: ["Reuse one password everywhere", "Turn off security alerts", "Use a unique password and multi-factor authentication"],
      answer: 2,
      explanation: "Unique passwords and multi-factor authentication improve account security."
    }
  ];

  function renderQuiz() {
    quizIndex = 0;
    quizScore = 0;
    quizAnswered = false;
    showQuestion();
  }

  function showQuestion() {
    const question = questions[quizIndex];
    $("quizProgress").textContent = `QUESTION ${quizIndex + 1} OF ${questions.length}`;
    $("quizScore").textContent = "Score: " + quizScore;
    $("quizBar").style.width = ((quizIndex / questions.length) * 100) + "%";
    $("quizQuestion").textContent = question.q;
    $("quizFeedback").textContent = "";
    $("nextQuestion").disabled = true;
    $("nextQuestion").textContent = quizIndex === questions.length - 1 ? "See results →" : "Next question →";

    $("quizOptions").innerHTML = question.options.map((option, index) =>
      `<button class="quiz-option" data-answer="${index}">${escapeHTML(option)}</button>`
    ).join("");

    $("quizOptions").querySelectorAll("button").forEach(button => {
      button.addEventListener("click", () => {
        if (quizAnswered) return;
        quizAnswered = true;

        const chosen = Number(button.dataset.answer);
        const correct = chosen === question.answer;
        if (correct) quizScore++;

        $("quizOptions").querySelectorAll("button").forEach(option => {
          option.disabled = true;
          if (Number(option.dataset.answer) === question.answer) option.classList.add("correct");
        });

        if (!correct) button.classList.add("wrong");

        $("quizScore").textContent = "Score: " + quizScore;
        $("quizFeedback").textContent = (correct ? "Correct! " : "Not quite. ") + question.explanation;
        $("nextQuestion").disabled = false;
      });
    });
  }

  $("nextQuestion").addEventListener("click", () => {
    if (!quizAnswered) return;

    if (quizIndex === questions.length - 1) {
      $("quizQuestion").textContent = `Quiz completed! You scored ${quizScore} out of ${questions.length}.`;
      $("quizOptions").innerHTML = "";
      $("quizFeedback").textContent = quizScore >= 4
        ? "Excellent work. Keep practising safe online habits."
        : "Keep learning. Review the explanations and try again.";
      $("quizBar").style.width = "100%";
      $("nextQuestion").textContent = "Try again";
      $("nextQuestion").disabled = false;
      $("nextQuestion").onclick = () => {
        $("nextQuestion").onclick = null;
        renderQuiz();
      };
      addTimeline("Phishing quiz completed", `Score: ${quizScore}/${questions.length}`);
      return;
    }

    quizIndex++;
    quizAnswered = false;
    showQuestion();
  });

  // CONTACTS
  $("contactForm").addEventListener("submit", event => {
    event.preventDefault();

    const contact = {
      id: Date.now(),
      name: $("contactName").value.trim(),
      role: $("contactRole").value.trim(),
      details: $("contactDetails").value.trim()
    };

    if (!contact.name || !contact.role) return;

    data.contacts.push(contact);
    saveData();
    $("contactForm").reset();
    renderContacts();
    addTimeline("Trusted contact added", contact.name);
    toast("Trusted contact added.");
  });

  function renderContacts() {
    if (!data.contacts.length) {
      $("contactList").textContent = "No contacts added yet.";
      $("contactList").className = "contact-list empty-state";
      return;
    }

    $("contactList").className = "contact-list";
    $("contactList").innerHTML = data.contacts.map(contact => `
      <div class="contact-card">
        <div><strong>${escapeHTML(contact.name)}</strong><small>${escapeHTML(contact.role)} · ${escapeHTML(contact.details || "No details added")}</small></div>
        <button class="remove-contact" data-remove="${contact.id}">Remove</button>
      </div>
    `).join("");

    $("contactList").querySelectorAll("[data-remove]").forEach(button => {
      button.addEventListener("click", () => {
        const id = Number(button.dataset.remove);
        const contact = data.contacts.find(item => item.id === id);
        data.contacts = data.contacts.filter(item => item.id !== id);
        saveData();
        renderContacts();
        addTimeline("Trusted contact removed", contact ? contact.name : "Contact");
      });
    });
  }

  // PROFILE SETTINGS
  $("profileName").value = localStorage.getItem(PROFILE_NAME) || "";
  $("profileAge").value = Number(localStorage.getItem(PROFILE_AGE)) < 18 ? "under18" : "adult";

  $("saveProfile").addEventListener("click", () => {
    const name = $("profileName").value.trim();
    if (!name) return toast("Please enter a name.");

    localStorage.setItem(PROFILE_NAME, name);
    $("welcomeName").textContent = name;
    $("sidebarName").textContent = name;
    $("profileModalName").textContent = name;
    $("profileFullName").textContent = name;
    toast("Profile name updated. Log out and log in again to update the saved login details.");
  });

  // THEME
  function applyTheme() {
    document.body.classList.toggle("light", data.theme === "light");
  }

  function toggleTheme() {
    data.theme = data.theme === "light" ? "dark" : "light";
    saveData();
    applyTheme();
  }

  $("themeToggle").addEventListener("click", toggleTheme);
  $("settingsTheme").addEventListener("click", toggleTheme);

  // EXPORT
  $("exportData").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "shieldly-demo-data.json";
    link.click();
    URL.revokeObjectURL(url);
    toast("Demo data export started.");
  });

  // CLEAR DEMO DATA
  $("clearData").addEventListener("click", () => {
    if (!confirm("Clear all incident reports, notes, contacts and timeline data? Your login details will remain saved.")) return;

    data = { ...defaultData };
    saveData();
    currentIncidentId = null;
    $("userNotes").value = "";
    renderAll();
    toast("Demo data cleared.");
  });

  function renderAll() {
    applyTheme();
    renderDashboard();
    renderAnalysis();
    renderTimeline();
    renderContacts();
  }
});