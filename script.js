const SUPABASE_URL = "https://amgarrfahzexuedsvvjp.supabase.co";

// Replace this with your Supabase PUBLISHABLE key from your old CS++ script.js.
const SUPABASE_KEY = "sb_publishable_17W2ARiIeN4TAbqAiq2ZUA_bSpMRWP8";

const supabaseClient = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");
const authMessage = document.getElementById("authMessage");

function showMessage(message) {
  authMessage.textContent = message;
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
      data: {
        display_name: name,
        account_type: accountType
      }
    }
  });

  if (error) {
    showMessage(error.message);
    return;
  }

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

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showMessage(error.message);
  }
});

async function loadDashboard() {
  const { data: userData, error: userError } =
    await supabaseClient.auth.getUser();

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

  document.getElementById("welcomeName").textContent =
    profile.display_name;

  let balance = 0;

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

    const { data: transactions, error: transactionError } =
      await supabaseClient
        .from("point_transactions")
        .select("amount")
        .eq("puppy_id", puppy.id);

    if (transactionError) {
      showMessage("Couldn't load points: " + transactionError.message);
      return;
    }

    balance = transactions.reduce(
      (total, transaction) => total + transaction.amount,
      0
    );
  }

  document.getElementById("pointsBalance").textContent = balance;

  authSection.hidden = true;
  dashboardSection.hidden = false;
}

document.getElementById("signOutButton").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showMessage(error.message);
    return;
  }

  dashboardSection.hidden = true;
  authSection.hidden = false;
  showMessage("You've signed out.");
});

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (session) {
    loadDashboard();
  } else {
    authSection.hidden = false;
    dashboardSection.hidden = true;
  }
});
