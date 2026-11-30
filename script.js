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
const fullHistorySection = document.getElementById("fullHistorySection");
const fullHistoryList = document.getElementById("fullHistoryList");
const viewFullHistoryButton = document.getElementById("viewFullHistoryButton");
const backToDashboardButton = document.getElementById("backToDashboardButton");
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

// Rewards Shop elements
const rewardsSection = document.getElementById("rewardsSection");
const ownerRewardControls = document.getElementById("ownerRewardControls");
const rewardForm = document.getElementById("rewardForm");
const rewardTitle = document.getElementById("rewardTitle");
const rewardDescription = document.getElementById("rewardDescription");
const rewardCost = document.getElementById("rewardCost");
const rewardSaveButton = document.getElementById("rewardSaveButton");
const rewardCancelEditButton = document.getElementById("rewardCancelEditButton");
const rewardManagerMessage = document.getElementById("rewardManagerMessage");
const ownerRewardList = document.getElementById("ownerRewardList");
const puppyRewardList = document.getElementById("puppyRewardList");
const puppyRedemptionHistory = document.getElementById("puppyRedemptionHistory");
const ownerRedemptionControls = document.getElementById("ownerRedemptionControls");
const redemptionPuppySelect = document.getElementById("redemptionPuppySelect");
const ownerRedemptionList = document.getElementById("ownerRedemptionList");

let currentProfile = null;
let currentPuppyId = null;
let connectedPuppies = [];
let savingPoints = false;
let editingTaskId = null;
let currentTasks = [];
let currentUserId = null;
let editingRewardId = null;
let currentRewards = [];
let currentRedemptions = [];

function showMessage(message) {
  authMessage.textContent = message;
}

function setBalance(value, heading, subtext) {
  document.getElementById("pointsBalance").textContent = value;
  document.getElementById("balanceHeading").textContent = heading;
  document.getElementById("balanceSubtext").textContent = subtext;
}

function renderPointHistory(transactions, target = pointHistoryList, limit = 5) {
  target.replaceChildren();

  const allTransactions = transactions || [];
  const displayedTransactions = limit === null
    ? allTransactions
    : allTransactions.slice(0, limit);

  if (displayedTransactions.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "No point activity yet.";
    target.appendChild(empty);
    return;
  }

  for (const transaction of displayedTransactions) {
    const item = document.createElement("article");
    item.className = "history-item";

    const details = document.createElement("div");
    details.className = "history-details";

    const reason = document.createElement("strong");
    reason.textContent = transaction.reason;

    const date = document.createElement("span");
    date.className = "history-date";
    date.textContent = new Date(transaction.created_at).toLocaleString();

    const owner = document.createElement("span");
    owner.className = "history-date";
    owner.textContent = `Given by: ${transaction.ownerName || "Unknown owner"}`;

    details.append(reason, date, owner);

    const amount = document.createElement("strong");
    amount.className = transaction.amount > 0
      ? "history-amount positive"
      : "history-amount negative";
    amount.textContent = `${transaction.amount > 0 ? "+" : ""}${transaction.amount} XP`;

    item.append(details, amount);
    target.appendChild(item);
  }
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

const owner = document.createElement("span");
owner.className = "history-date";
owner.textContent = `Given by: ${transaction.ownerName || "Unknown owner"}`;

details.append(reason, date, owner);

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
    .select(`
      id,
      amount,
      reason,
      created_at,
      created_by
    `)
    .eq("puppy_id", puppyId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const transactions = data || [];

  const ownerIds = [
    ...new Set(
      transactions
        .map(transaction => transaction.created_by)
        .filter(Boolean)
    )
  ];

  if (ownerIds.length === 0) return transactions;

  const { data: owners, error: ownerError } = await supabaseClient
    .from("profiles")
    .select("id, display_name")
    .in("id", ownerIds);

  if (ownerError) throw ownerError;

  const ownerNames = new Map(
    (owners || []).map(owner => [owner.id, owner.display_name])
  );

  return transactions.map(transaction => ({
    ...transaction,
    ownerName: ownerNames.get(transaction.created_by) || "Unknown owner"
  }));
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
  ownerRewardControls.hidden = profile.account_type !== "owner";
  ownerRedemptionControls.hidden = profile.account_type !== "owner";
  document.getElementById("puppyShopArea").hidden = profile.account_type !== "puppy";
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
    redemptionPuppySelect.replaceChildren();
    for (const puppy of connectedPuppies) {
      const taskOption = document.createElement("option");
      taskOption.value = puppy.id;
      taskOption.textContent = puppy.display_name;
      taskPuppySelect.appendChild(taskOption);
      const redemptionOption = document.createElement("option");
      redemptionOption.value = puppy.id;
      redemptionOption.textContent = puppy.display_name;
      redemptionPuppySelect.appendChild(redemptionOption);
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
      rewardManagerMessage.textContent = "You can set up your shared shop now. Connect a puppy to receive requests.";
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

  try {
    await refreshRewards();
  } catch (error) {
    rewardManagerMessage.textContent = "Couldn't load the Rewards Shop: " + error.message;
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
viewFullHistoryButton.addEventListener("click", async () => {
  const puppyId = currentProfile?.account_type === "owner"
    ? ownerPuppySelect.value
    : currentPuppyId;

  if (!puppyId) {
    alert("Connect and select a puppy first.");
    return;
  }

  viewFullHistoryButton.disabled = true;
  viewFullHistoryButton.textContent = "Loading...";

  try {
    const transactions = await fetchTransactions(puppyId);

    renderPointHistory(transactions, fullHistoryList, null);

    dashboardSection.hidden = true;
    fullHistorySection.hidden = false;
    fullHistorySection.scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    alert("Couldn't load full history: " + error.message);
  } finally {
    viewFullHistoryButton.disabled = false;
    viewFullHistoryButton.textContent = "View Full History";
  }
});

backToDashboardButton.addEventListener("click", () => {
  fullHistorySection.hidden = true;
  dashboardSection.hidden = false;
  dashboardSection.scrollIntoView({ behavior: "smooth" });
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

/* ---------------- Rewards Shop ---------------- */

function resetRewardForm() {
  editingRewardId = null;
  rewardForm.reset();
  rewardSaveButton.textContent = "Add reward";
  rewardCancelEditButton.hidden = true;
}

function makeRewardCard(reward, ownerMode) {
  const card = document.createElement("article");
  card.className = "reward-card";
  const top = document.createElement("div");
  top.className = "reward-card-top";
  const title = document.createElement("h3");
  title.textContent = reward.title;
  const cost = document.createElement("strong");
  cost.className = "reward-cost";
  cost.textContent = `${reward.cost} XP`;
  top.append(title, cost);
  card.appendChild(top);

  if (reward.description) {
    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = reward.description;
    card.appendChild(description);
  }

  if (ownerMode) {
    const actions = document.createElement("div");
    actions.className = "task-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "secondary-button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => beginEditReward(reward));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger-button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => removeReward(reward));
    actions.append(edit, remove);
    card.appendChild(actions);
  } else {
    const request = document.createElement("button");
    request.type = "button";
    request.className = "reward-request-button";
    request.textContent = "Request redemption";
    request.addEventListener("click", () => requestReward(reward));
    card.appendChild(request);
  }
  return card;
}

function beginEditReward(reward) {
  editingRewardId = reward.id;
  rewardTitle.value = reward.title;
  rewardDescription.value = reward.description || "";
  rewardCost.value = String(reward.cost);
  rewardSaveButton.textContent = "Save changes";
  rewardCancelEditButton.hidden = false;
  rewardTitle.focus();
  rewardManagerMessage.textContent = "Editing reward. Save your changes when ready.";
}

async function removeReward(reward) {
  if (!confirm(`Remove "${reward.title}" from the shop? Existing redemption history will be kept.`)) return;
  // Archive rather than hard-delete so old redemption history and foreign keys remain intact.
  const { error } = await supabaseClient
    .from("rewards")
    .update({ is_active: false })
    .eq("id", reward.id);
  if (error) {
    rewardManagerMessage.textContent = "Couldn't remove reward: " + error.message;
    return;
  }
  if (editingRewardId === reward.id) resetRewardForm();
  rewardManagerMessage.textContent = "Reward removed from the shop. Past requests are preserved.";
  await refreshRewards();
}

async function fetchOwnerRewards() {
  const { data, error } = await supabaseClient
    .from("rewards")
    .select("id, owner_id, title, description, cost, is_active, created_at")
    .eq("owner_id", currentUserId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function fetchPuppyRewards() {
  const { data, error } = await supabaseClient
    .from("rewards")
    .select("id, owner_id, title, description, cost, is_active, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function fetchRedemptions(puppyId) {
  if (!puppyId) return [];
  const { data, error } = await supabaseClient
    .from("redemptions")
    .select("id, reward_id, puppy_id, requested_by, status, requested_at, reward:rewards(title, cost)")
    .eq("puppy_id", puppyId)
    .order("requested_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

function renderOwnerRewards(rewards) {
  ownerRewardList.replaceChildren();
  if (!rewards.length) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "Your shop is empty. Add your first reward above.";
    ownerRewardList.appendChild(empty);
    return;
  }
  rewards.forEach(reward => ownerRewardList.appendChild(makeRewardCard(reward, true)));
}

function renderPuppyRewards(rewards) {
  puppyRewardList.replaceChildren();
  if (!rewards.length) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "There aren't any rewards in the shop yet.";
    puppyRewardList.appendChild(empty);
    return;
  }
  rewards.forEach(reward => puppyRewardList.appendChild(makeRewardCard(reward, false)));
}

function renderRedemptionHistory(redemptions, target, ownerMode) {
  target.replaceChildren();
  if (!redemptions.length) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "No redemption requests yet.";
    target.appendChild(empty);
    return;
  }

  for (const redemption of redemptions) {
    const card = document.createElement("article");
    card.className = "redemption-card";
    const top = document.createElement("div");
    top.className = "task-card-top";
    const title = document.createElement("h3");
    title.textContent = redemption.reward?.title || "Reward";
    const status = document.createElement("span");
    status.className = "redemption-status status-" + redemption.status;
    status.textContent = redemption.status.charAt(0).toUpperCase() + redemption.status.slice(1);
    top.append(title, status);
    card.appendChild(top);

    const cost = document.createElement("p");
    cost.className = "redemption-meta";
    cost.textContent = `${redemption.reward?.cost ?? "—"} XP · Requested ${new Date(redemption.requested_at).toLocaleString()}`;
    card.appendChild(cost);

    if (ownerMode && redemption.status === "pending") {
      const actions = document.createElement("div");
      actions.className = "task-actions";
      const approve = document.createElement("button");
      approve.type = "button";
      approve.className = "task-complete-button";
      approve.textContent = "Approve & deduct points";
      approve.addEventListener("click", () => decideRedemption(redemption, "approve"));
      const reject = document.createElement("button");
      reject.type = "button";
      reject.className = "danger-button";
      reject.textContent = "Reject";
      reject.addEventListener("click", () => decideRedemption(redemption, "reject"));
      actions.append(approve, reject);
      card.appendChild(actions);
    }
    target.appendChild(card);
  }
}

async function refreshRewards() {
  rewardManagerMessage.textContent = "Loading Rewards Shop...";
  if (currentProfile?.account_type === "owner") {
    currentRewards = await fetchOwnerRewards();
    renderOwnerRewards(currentRewards);
    const puppyId = redemptionPuppySelect.value || connectedPuppies[0]?.id || "";
    if (puppyId && !redemptionPuppySelect.value) redemptionPuppySelect.value = puppyId;
    currentRedemptions = await fetchRedemptions(puppyId);
    renderRedemptionHistory(currentRedemptions, ownerRedemptionList, true);
    rewardManagerMessage.textContent = "Your shared shop is available to all connected puppies.";
  } else if (currentProfile?.account_type === "puppy") {
    currentRewards = await fetchPuppyRewards();
    renderPuppyRewards(currentRewards);
    currentRedemptions = await fetchRedemptions(currentPuppyId);
    renderRedemptionHistory(currentRedemptions, puppyRedemptionHistory, false);
    rewardManagerMessage.textContent = "Requests and their status are shown in your personal history.";
  }
}

async function requestReward(reward) {
  if (!currentPuppyId) {
    rewardManagerMessage.textContent = "Your puppy account isn't ready yet.";
    return;
  }
  if (!confirm(`Request "${reward.title}" for ${reward.cost} XP? Your points are only deducted if the owner approves.`)) return;
  rewardManagerMessage.textContent = "Sending redemption request...";
  const { error } = await supabaseClient.from("redemptions").insert({
    reward_id: reward.id,
    puppy_id: currentPuppyId,
    requested_by: currentUserId,
    status: "pending"
  });
  if (error) {
    rewardManagerMessage.textContent = "Couldn't request reward: " + error.message;
    return;
  }
  rewardManagerMessage.textContent = "Request sent! Your owner can now review it.";
  await refreshRewards();
}

async function decideRedemption(redemption, decision) {
  const verb = decision === "approve" ? "approve this request and deduct its points" : "reject this request";
  if (!confirm(`Are you sure you want to ${verb}?`)) return;
  rewardManagerMessage.textContent = decision === "approve" ? "Approving request..." : "Rejecting request...";
  const functionName = decision === "approve" ? "approve_redemption" : "reject_redemption";
  const { error } = await supabaseClient.rpc(functionName, { p_redemption_id: redemption.id });
  if (error) {
    rewardManagerMessage.textContent = "Couldn't process request: " + error.message;
    return;
  }
  rewardManagerMessage.textContent = decision === "approve"
    ? "Request approved and points deducted."
    : "Request rejected. No points were deducted.";
  await refreshRewards();
  if (ownerPuppySelect.value === redemption.puppy_id) {
    try { await refreshOwnerPuppyData(); } catch (e) {
      rewardManagerMessage.textContent += " Balance refresh failed: " + e.message;
    }
  }
}

rewardForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = rewardTitle.value.trim();
  const description = rewardDescription.value.trim();
  const cost = Number(rewardCost.value);
  if (!title) {
    rewardManagerMessage.textContent = "Please enter a reward name.";
    return;
  }
  if (!Number.isInteger(cost) || cost <= 0 || cost > 1000000) {
    rewardManagerMessage.textContent = "Cost must be a whole number from 1 to 1,000,000.";
    return;
  }

  rewardSaveButton.disabled = true;
  rewardManagerMessage.textContent = editingRewardId ? "Saving reward..." : "Adding reward...";
  let result;
  if (editingRewardId) {
    result = await supabaseClient.from("rewards").update({
      title, description: description || null, cost
    }).eq("id", editingRewardId);
  } else {
    result = await supabaseClient.from("rewards").insert({
      owner_id: currentUserId,
      created_by: currentUserId,
      puppy_id: null,
      title,
      description: description || null,
      cost,
      is_active: true
    });
  }
  rewardSaveButton.disabled = false;
  if (result.error) {
    rewardManagerMessage.textContent = "Couldn't save reward: " + result.error.message;
    return;
  }
  const wasEditing = Boolean(editingRewardId);
  resetRewardForm();
  rewardManagerMessage.textContent = wasEditing ? "Reward updated." : "Reward added to the shared shop.";
  await refreshRewards();
});

rewardCancelEditButton.addEventListener("click", () => {
  resetRewardForm();
  rewardManagerMessage.textContent = "Edit cancelled.";
});

redemptionPuppySelect.addEventListener("change", async () => {
  try {
    const list = await fetchRedemptions(redemptionPuppySelect.value);
    currentRedemptions = list;
    renderRedemptionHistory(list, ownerRedemptionList, true);
  } catch (error) {
    rewardManagerMessage.textContent = "Couldn't load requests: " + error.message;
  }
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
    currentRewards = [];
    currentRedemptions = [];
    renderTasks([]);
    ownerRewardList.replaceChildren();
    puppyRewardList.replaceChildren();
    ownerRedemptionList.replaceChildren();
    puppyRedemptionHistory.replaceChildren();
  }
});
