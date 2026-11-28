// Keep your existing Supabase project URL and PUBLISHABLE key here.
const SUPABASE_URL = "https://amgarrfahzexuedsvvjp.supabase.co";
const SUPABASE_KEY = "sb_publishable_17W2ARiIeN4TAbqAiq2ZUA_bSpMRWP8";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");
const authMessage = document.getElementById("authMessage");
const ownerPairing = document.getElementById("ownerPairing");
const puppyPairing = document.getElementById("puppyPairing");
const ownerPoints = document.getElementById("ownerPoints");
const pointHistory = document.getElementById("pointHistory");
const pointHistoryList = document.getElementById("pointHistoryList");
const ownerPuppySelect = document.getElementById("ownerPuppySelect");
const pointReason = document.getElementById("pointReason");
const pointActionMessage = document.getElementById("pointActionMessage");
const tasksSection = document.getElementById("tasksSection");
const ownerTaskControls = document.getElementById("ownerTaskControls");
const taskPuppySelect = document.getElementById("taskPuppySelect");
const taskForm = document.getElementById("taskForm");
const taskTitle = document.getElementById("taskTitle");
const taskDescription = document.getElementById("taskDescription");
const taskPoints = document.getElementById("taskPoints");
const taskList = document.getElementById("taskList");
const taskManagerMessage = document.getElementById("taskManagerMessage");
const taskSaveButton = document.getElementById("taskSaveButton");
const taskCancelEditButton = document.getElementById("taskCancelEditButton");

let currentProfile = null;
let currentPuppyId = null;
let connectedPuppies = [];
let savingPoints = false;
let editingTaskId = null;
let currentTasks = [];
let currentUserId = null;

function showMessage(message) {
  authMessage.textContent = message;
}

function setBalance(value, heading, subtext) {
  document.getElementById("pointsBalance").textContent = value;
  document.getElementById("balanceHeading").textContent = heading;
  document.getElementById("balanceSubtext").textContent = subtext;
}

function renderPointHistory(transactions) {
  pointHistoryList.replaceChildren();
  transactions = (transactions || []).slice(0, 30);
  if (!transactions || transactions.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "No point activity yet.";
    pointHistoryList.appendChild(empty);
    return;
  }

  for (const transaction of transactions) {
    const item = document.createElement("article");
    item.className = "history-item";
    const details = document.createElement("div");
    details.className = "history-details";
    const reason = document.createElement("strong");
    reason.textContent = transaction.reason;
    const date = document.createElement("span");
    date.className = "history-date";
    date.textContent = new Date(transaction.created_at).toLocaleString();
    details.append(reason, date);

    const amount = document.createElement("strong");
    amount.className = transaction.amount > 0 ? "history-amount positive" : "history-amount negative";
    amount.textContent = `${transaction.amount > 0 ? "+" : ""}${transaction.amount} XP`;
    item.append(details, amount);
    pointHistoryList.appendChild(item);
  }
}

async function fetchTransactions(puppyId) {
  const { data, error } = await supabaseClient
    .from("point_transactions")
    .select("id, amount, reason, created_at")
    .eq("puppy_id", puppyId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function refreshOwnerPuppyData() {
  const puppyId = ownerPuppySelect.value;
  if (!puppyId) {
    currentPuppyId = null;
    setBalance("—", "SELECT A PUPPY", "Connect a puppy account to manage points.");
    renderPointHistory([]);
    return;
  }

  currentPuppyId = puppyId;
  const transactions = await fetchTransactions(puppyId);
  const balance = transactions.reduce((total, transaction) => total + transaction.amount, 0);
  const selectedPuppy = connectedPuppies.find(puppy => puppy.id === puppyId);
  setBalance(balance, "PUPPY'S CURRENT BALANCE", selectedPuppy ? `${selectedPuppy.display_name}'s points` : "Current puppy balance");
  renderPointHistory(transactions);
}

async function fetchTasks(puppyId) {
  const { data, error } = await supabaseClient
    .from("tasks")
    .select("id, puppy_id, title, description, points, is_active, is_completed, completed_at, created_at")
    .eq("puppy_id", puppyId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

function resetTaskForm() {
  editingTaskId = null;
  taskForm.reset();
  taskPoints.value = "0";
  taskSaveButton.textContent = "Create task";
  taskCancelEditButton.hidden = true;
}

function renderTasks(tasks) {
  taskList.replaceChildren();
  if (!tasks.length) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "No tasks yet.";
    taskList.appendChild(empty);
    return;
  }

  for (const task of tasks) {
    const card = document.createElement("article");
    card.className = "task-card" + (task.is_completed ? " task-completed" : "");
    const top = document.createElement("div");
    top.className = "task-card-top";
    const title = document.createElement("h3");
    title.textContent = task.title;
    const points = document.createElement("strong");
    points.className = "task-points";
    points.textContent = `${task.points} XP`;
    top.append(title, points);
    card.appendChild(top);

    if (task.description) {
      const description = document.createElement("p");
      description.className = "task-description";
      description.textContent = task.description;
      card.appendChild(description);
    }

    if (task.is_completed) {
      const status = document.createElement("span");
      status.className = "task-status completed-status";
      status.textContent = "✓ Completed";
      card.appendChild(status);
      if (task.completed_at) {
        const date = document.createElement("span");
        date.className = "history-date task-completed-date";
        date.textContent = `Completed ${new Date(task.completed_at).toLocaleString()}`;
        card.appendChild(date);
      }
    } else {
      const status = document.createElement("span");
      status.className = "task-status active-status";
      status.textContent = "In progress";
      card.appendChild(status);
    }

    if (currentProfile?.account_type === "owner") {
      const actions = document.createElement("div");
      actions.className = "task-actions";
      if (!task.is_completed) {
        const complete = document.createElement("button");
        complete.type = "button";
        complete.className = "task-complete-button";
        complete.textContent = `Mark complete (+${task.points} XP)`;
        complete.addEventListener("click", () => completeTask(task));
        actions.appendChild(complete);
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "secondary-button";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => beginEditTask(task));
        actions.appendChild(edit);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "danger-button";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => deleteTask(task));
      actions.appendChild(remove);
      card.appendChild(actions);
    }
    taskList.appendChild(card);
  }
}

async function refreshTasks() {
  const puppyId = currentProfile?.account_type === "owner" ? taskPuppySelect.value : currentPuppyId;
  if (!puppyId) {
    currentTasks = [];
    renderTasks([]);
    return;
  }
  taskManagerMessage.textContent = "Loading tasks...";
  try {
    currentTasks = await fetchTasks(puppyId);
    renderTasks(currentTasks);
    taskManagerMessage.textContent = currentTasks.length ? "Tasks are up to date." : "Create the first task for this puppy.";
  } catch (error) {
    taskManagerMessage.textContent = "Couldn't load tasks: " + error.message;
  }
}

function beginEditTask(task) {
  editingTaskId = task.id;
  taskTitle.value = task.title;
  taskDescription.value = task.description || "";
  taskPoints.value = String(task.points);
  taskSaveButton.textContent = "Save changes";
  taskCancelEditButton.hidden = false;
  taskTitle.focus();
  taskManagerMessage.textContent = "Editing task. Save your changes when ready.";
}

async function completeTask(task) {
  if (!confirm(`Mark "${task.title}" complete and award ${task.points} points?`)) return;
  taskManagerMessage.textContent = "Completing task and awarding points...";
  const { error } = await supabaseClient.rpc("complete_task", { p_task_id: task.id });
  if (error) {
    taskManagerMessage.textContent = "Couldn't complete task: " + error.message;
    return;
  }
  taskManagerMessage.textContent = `Task completed! ${task.points} points awarded.`;
  await refreshTasks();
  if (ownerPuppySelect.value === task.puppy_id) {
    try { await refreshOwnerPuppyData(); } catch (e) { pointActionMessage.textContent = "Task completed; balance refresh failed: " + e.message; }
  }
}

async function deleteTask(task) {
  if (!confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
  const { error } = await supabaseClient.from("tasks").delete().eq("id", task.id);
  if (error) {
    taskManagerMessage.textContent = "Couldn't delete task: " + error.message;
    return;
  }
  if (editingTaskId === task.id) resetTaskForm();
  taskManagerMessage.textContent = "Task deleted.";
  await refreshTasks();
}

async function loadDashboard() {
  const { data: userData, error: userError } = await supabaseClient.auth.getUser();
  if (userError || !userData.user) {
    authSection.hidden = false;
    dashboardSection.hidden = true;
    return;
  }

  const user = userData.user;
  const { data: profile, error: profileError } = await supabaseClient
    .from("profiles")
    .select("display_name, account_type")
    .eq("id", user.id)
    .single();

  if (profileError) {
    showMessage("Couldn't load your profile: " + profileError.message);
    return;
  }

  currentProfile = profile;
  currentUserId = user.id;
  document.getElementById("welcomeName").textContent = profile.display_name;
  ownerTaskControls.hidden = profile.account_type !== "owner";
  ownerPairing.hidden = profile.account_type !== "owner";
  puppyPairing.hidden = profile.account_type !== "puppy";
  ownerPoints.hidden = profile.account_type !== "owner";
  pointHistory.hidden = false;

  if (profile.account_type === "puppy") {
    const { data: puppy, error: puppyError } = await supabaseClient
      .from("puppies")
      .select("id")
      .eq("user_id", user.id)
      .single();
    if (puppyError) {
      showMessage("Couldn't load your puppy account: " + puppyError.message);
      return;
    }
    currentPuppyId = puppy.id;
    taskManagerMessage.textContent = "";
    try {
      const transactions = await fetchTransactions(puppy.id);
      const balance = transactions.reduce((total, transaction) => total + transaction.amount, 0);
      setBalance(balance, "YOUR CURRENT BALANCE", "Keep up the great work!");
      renderPointHistory(transactions);
      await refreshTasks();
    } catch (error) {
      showMessage("Couldn't load point activity: " + error.message);
      return;
    }
  } else {
    const { data: puppies, error: puppiesError } = await supabaseClient
      .from("puppies")
      .select("id, display_name")
      .order("display_name");
    if (puppiesError) {
      showMessage("Couldn't load connected puppies: " + puppiesError.message);
      return;
    }
    connectedPuppies = puppies || [];
    ownerPuppySelect.replaceChildren();
    taskPuppySelect.replaceChildren();
    for (const puppy of connectedPuppies) {
      const taskOption = document.createElement("option");
      taskOption.value = puppy.id;
      taskOption.textContent = puppy.display_name;
      taskPuppySelect.appendChild(taskOption);
    }

    if (connectedPuppies.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No connected puppies yet";
      ownerPuppySelect.appendChild(option);
      setBalance("—", "SELECT A PUPPY", "Connect a puppy account to manage points.");
      renderPointHistory([]);
      pointActionMessage.textContent = "Generate a pairing code above to connect a puppy.";
      taskManagerMessage.textContent = "Connect a puppy before creating tasks.";
      renderTasks([]);
    } else {
      for (const puppy of connectedPuppies) {
        const option = document.createElement("option");
        option.value = puppy.id;
        option.textContent = puppy.display_name;
        ownerPuppySelect.appendChild(option);
      }
      pointActionMessage.textContent = "Choose one star for each point transaction.";
      try {
        await refreshOwnerPuppyData();
        await refreshTasks();
      } catch (error) {
        showMessage("Couldn't load point activity: " + error.message);
        return;
      }
    }
  }

  authSection.hidden = true;
  dashboardSection.hidden = false;
}

document.getElementById("signupForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  const accountType = document.getElementById("signupAccountType").value;
  showMessage("Creating your account...");
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: window.location.origin + window.location.pathname,
      data: { display_name: name, account_type: accountType }
    }
  });
  if (error) return showMessage(error.message);
  if (data.session) {
    showMessage("Account created!");
    await loadDashboard();
  } else {
    showMessage("Account created! Check your email to confirm your account.");
  }
});

document.getElementById("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  showMessage("Logging in...");
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) showMessage(error.message);
});

document.getElementById("signOutButton").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) return showMessage(error.message);
  dashboardSection.hidden = true;
  authSection.hidden = false;
  showMessage("You've signed out.");
});

ownerPuppySelect.addEventListener("change", async () => {
  pointActionMessage.textContent = "Loading puppy activity...";
  try {
    await refreshOwnerPuppyData();
    pointActionMessage.textContent = "Choose one star for each point transaction.";
  } catch (error) {
    pointActionMessage.textContent = "Couldn't load activity: " + error.message;
  }
});

// One tap = exactly one transaction, using the amount printed on that star.
document.querySelectorAll(".point-star-button").forEach(button => {
  button.addEventListener("click", async () => {
    if (savingPoints) return;
    const puppyId = ownerPuppySelect.value;
    const amount = Number(button.dataset.amount);
    const reason = pointReason.value.trim();

    if (!puppyId) {
      pointActionMessage.textContent = "Connect and select a puppy first.";
      return;
    }
    if (!reason) {
      pointActionMessage.textContent = "Please enter a reason before choosing a star.";
      pointReason.focus();
      return;
    }

    savingPoints = true;
    document.querySelectorAll(".point-star-button").forEach(item => item.disabled = true);
    pointActionMessage.textContent = `Saving ${amount > 0 ? "+" : ""}${amount} points...`;

    const { error } = await supabaseClient.from("point_transactions").insert({
      puppy_id: puppyId,
      created_by: (await supabaseClient.auth.getUser()).data.user.id,
      amount,
      reason
    });

    savingPoints = false;
    document.querySelectorAll(".point-star-button").forEach(item => item.disabled = false);

    if (error) {
      pointActionMessage.textContent = "Couldn't save points: " + error.message;
      return;
    }

    pointReason.value = "";
    pointActionMessage.textContent = `${amount > 0 ? "+" : ""}${amount} points recorded!`;
    try {
      await refreshOwnerPuppyData();
    } catch (refreshError) {
      pointActionMessage.textContent += " Balance refresh failed: " + refreshError.message;
    }
  });
});

taskPuppySelect.addEventListener("change", async () => {
  resetTaskForm();
  await refreshTasks();
});

taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const puppyId = taskPuppySelect.value;
  const title = taskTitle.value.trim();
  const description = taskDescription.value.trim();
  const points = Number(taskPoints.value);
  if (!puppyId) {
    taskManagerMessage.textContent = "Connect and select a puppy first.";
    return;
  }
  if (!title) {
    taskManagerMessage.textContent = "Please enter a task title.";
    return;
  }
  if (!Number.isInteger(points) || points < 0 || points > 100000) {
    taskManagerMessage.textContent = "Points must be a whole number from 0 to 100,000.";
    return;
  }

  taskSaveButton.disabled = true;
  taskManagerMessage.textContent = editingTaskId ? "Saving changes..." : "Creating task...";
  const payload = { title, description: description || null, points };
  let result;
  if (editingTaskId) {
    result = await supabaseClient.from("tasks").update(payload).eq("id", editingTaskId);
  } else {
    result = await supabaseClient.from("tasks").insert({
      ...payload,
      puppy_id: puppyId,
      created_by: currentUserId
    });
  }
  taskSaveButton.disabled = false;
  if (result.error) {
    taskManagerMessage.textContent = "Couldn't save task: " + result.error.message;
    return;
  }
  const wasEditing = Boolean(editingTaskId);
  resetTaskForm();
  taskManagerMessage.textContent = wasEditing ? "Task updated." : "Task created.";
  await refreshTasks();
});

taskCancelEditButton.addEventListener("click", () => {
  resetTaskForm();
  taskManagerMessage.textContent = "Edit cancelled.";
});

document.getElementById("generateCodeButton").addEventListener("click", async () => {
  const button = document.getElementById("generateCodeButton");
  const output = document.getElementById("generatedCode");
  button.disabled = true;
  output.textContent = "Generating code...";
  const { data, error } = await supabaseClient.rpc("create_pairing_code");
  button.disabled = false;
  if (error) {
    output.textContent = "Error: " + error.message;
    return;
  }
  output.textContent = "Your pairing code: " + data;
});

document.getElementById("redeemCodeButton").addEventListener("click", async () => {
  const button = document.getElementById("redeemCodeButton");
  const input = document.getElementById("pairingCodeInput");
  const message = document.getElementById("pairingMessage");
  const code = input.value.trim().toUpperCase();
  if (!code) {
    message.textContent = "Please enter a pairing code.";
    return;
  }
  button.disabled = true;
  message.textContent = "Connecting...";
  const { error } = await supabaseClient.rpc("redeem_pairing_code", { p_code: code });
  button.disabled = false;
  if (error) {
    message.textContent = "Error: " + error.message;
    return;
  }
  message.textContent = "Successfully connected to your owner! 🐾";
  input.value = "";
  await loadDashboard();
});

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (session) loadDashboard();
  else {
    authSection.hidden = false;
    dashboardSection.hidden = true;
    currentProfile = null;
    currentPuppyId = null;
    currentUserId = null;
    currentTasks = [];
    renderTasks([]);
  }
});
