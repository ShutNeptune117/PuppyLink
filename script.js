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

let currentProfile = null;
let currentPuppyId = null;
let connectedPuppies = [];
let savingPoints = false;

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
  document.getElementById("welcomeName").textContent = profile.display_name;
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
    try {
      const transactions = await fetchTransactions(puppy.id);
      const balance = transactions.reduce((total, transaction) => total + transaction.amount, 0);
      setBalance(balance, "YOUR CURRENT BALANCE", "Keep up the great work!");
      renderPointHistory(transactions);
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

    if (connectedPuppies.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "No connected puppies yet";
      ownerPuppySelect.appendChild(option);
      setBalance("—", "SELECT A PUPPY", "Connect a puppy account to manage points.");
      renderPointHistory([]);
      pointActionMessage.textContent = "Generate a pairing code above to connect a puppy.";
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
  }
});
