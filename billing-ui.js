/* DULEARN Studio account and billing UI.
 * Configure the public Supabase publishable/anon key and deployed Worker URL below.
 * Never put a Supabase service-role key or Razorpay secret in this browser file.
 */
(() => {
  'use strict';
  const CONFIG = {
    supabaseUrl: 'https://yevwuyxquyamolhvmdw.supabase.co',
    supabaseAnonKey: 'PASTE_SUPABASE_PUBLISHABLE_OR_ANON_KEY_HERE',
    workerUrl: 'PASTE_DULEARN_WORKER_URL_HERE'
  };
  const configured = () =>
    CONFIG.supabaseUrl.startsWith('https://') &&
    CONFIG.supabaseAnonKey &&
    !CONFIG.supabaseAnonKey.includes('PASTE_') &&
    CONFIG.workerUrl.startsWith('https://') &&
    !CONFIG.workerUrl.includes('PASTE_');

  const style = document.createElement('style');
  style.textContent = `
    #dlAccountLauncher{position:fixed;right:16px;top:16px;z-index:10020;border:1px solid #4b75a8;background:#17345a;color:#fff;border-radius:999px;padding:9px 14px;font-weight:700;box-shadow:0 5px 20px #0005}
    #dlAccountPanel{position:fixed;right:16px;top:62px;z-index:10021;width:min(360px,calc(100vw - 24px));max-height:calc(100vh - 86px);overflow:auto;background:#101d30;color:#edf4ff;border:1px solid #3b5271;border-radius:14px;padding:16px;box-shadow:0 16px 48px #0009}
    #dlAccountPanel[hidden],#dlAccountLauncher[hidden]{display:none}
    #dlAccountPanel h2{font-size:18px;margin:0 0 8px}
    #dlAccountPanel p{color:#b8c7da;font-size:13px;line-height:1.45}
    #dlAccountPanel label{display:block;font-size:12px;margin:10px 0 4px}
    #dlAccountPanel input{width:100%;margin:3px 0 8px}
    #dlAccountPanel .dl-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
    #dlAccountPanel button{padding:8px 11px}
    #dlAccountPanel .dl-primary{background:#1d4ed8;border-color:#60a5fa}
    #dlAccountPanel .dl-plan{border:1px solid #344b69;border-radius:10px;padding:10px;margin:8px 0}
    #dlAccountPanel .dl-muted{font-size:11px;color:#9fb3cc}
    #dlAccountPanel #dlStatus{padding:9px;border-radius:8px;background:#172b45;margin:10px 0;font-size:13px}
    body.recording #dlAccountLauncher,body.recording #dlAccountPanel{display:none!important}
    @media(max-width:600px){#dlAccountLauncher{top:8px;right:8px;padding:7px 10px;font-size:12px}#dlAccountPanel{top:50px;right:8px}}
  `;
  document.head.appendChild(style);

  const launcher = document.createElement('button');
  launcher.id = 'dlAccountLauncher';
  launcher.type = 'button';
  launcher.textContent = 'Account · Free';
  const panel = document.createElement('section');
  panel.id = 'dlAccountPanel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'DULEARN account and subscription');
  panel.innerHTML = `
    <h2>DULEARN Account</h2>
    <p id="dlIntro">Sign in to manage your DULEARN Studio plan.</p>
    <div id="dlAuth">
      <label for="dlEmail">Email</label><input id="dlEmail" type="email" autocomplete="email" placeholder="you@example.com">
      <label for="dlPassword">Password</label><input id="dlPassword" type="password" autocomplete="current-password" placeholder="At least 8 characters">
      <div class="dl-actions"><button class="dl-primary" id="dlSignIn" type="button">Sign in</button><button id="dlSignUp" type="button">Create account</button></div>
    </div>
    <div id="dlMember" hidden>
      <div id="dlStatus">Checking subscription…</div>
      <div class="dl-plan"><b>Free · ₹0</b><p>Studio basics with DULEARN watermark.</p></div>
      <div class="dl-plan"><b>Pro Monthly · ₹99</b><p>30 days of Pro access.</p><button class="dl-primary" type="button" data-dl-plan="monthly">Upgrade monthly</button></div>
      <div class="dl-plan"><b>Pro Yearly · ₹499</b><p>365 days of Pro access.</p><button class="dl-primary" type="button" data-dl-plan="yearly">Upgrade yearly</button></div>
      <div class="dl-actions"><button id="dlRefresh" type="button">Refresh plan</button><button id="dlSignOut" type="button">Sign out</button></div>
    </div>
    <p class="dl-muted" id="dlFoot">Payments are processed only after server-side verification. No automatic renewal is included.</p>
    <div class="dl-actions"><button id="dlClose" type="button">Close</button></div>
  `;
  document.body.append(launcher, panel);
  const $ = id => document.getElementById(id);
  const status = message => { $('dlStatus').textContent = message; };
  const setPlan = plan => { launcher.textContent = 'Account · ' + (plan === 'pro' ? 'Pro' : 'Free'); document.body.dataset.dulearnPlan = plan; };
  launcher.addEventListener('click', () => { panel.hidden = !panel.hidden; });
  $('dlClose').addEventListener('click', () => { panel.hidden = true; });

  let client = null, currentSession = null, subscription = null;
  function showMember(session) {
    currentSession = session;
    $('dlAuth').hidden = !!session;
    $('dlMember').hidden = !session;
    $('dlIntro').textContent = session ? session.user.email : 'Sign in to manage your DULEARN Studio plan.';
    if (!session) setPlan('free');
  }
  async function worker(path, options = {}) {
    if (!CONFIG.workerUrl.startsWith('https://') || CONFIG.workerUrl.includes('PASTE_')) throw new Error('Billing Worker is not configured yet.');
    const token = currentSession?.access_token;
    if (!token) throw new Error('Please sign in again.');
    const response = await fetch(CONFIG.workerUrl.replace(/\/$/, '') + path, {
      ...options,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Billing service error (' + response.status + ')');
    return data;
  }
  async function refreshSubscription() {
    if (!currentSession) return;
    if (!CONFIG.workerUrl.startsWith('https://') || CONFIG.workerUrl.includes('PASTE_')) {
      status('Signed in. Subscription verification will be available after the Worker is deployed and configured.');
      setPlan('free'); return;
    }
    try {
      const data = await worker('/subscription');
      subscription = data;
      const active = data.status === 'active' && data.plan !== 'free';
      setPlan(active ? 'pro' : 'free');
      status(active ? 'Pro active · valid until ' + new Date(data.current_period_end).toLocaleString() : 'Free plan · no active Pro subscription.');
    } catch (error) {
      setPlan('free');
      status('Could not verify plan: ' + error.message + ' Pro features remain locked.');
    }
  }
  async function loadRazorpay() {
    if (window.Razorpay) return;
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = resolve; script.onerror = () => reject(new Error('Could not load Razorpay Checkout.'));
      document.head.appendChild(script);
    });
  }
  async function upgrade(plan) {
    try {
      if (!currentSession) throw new Error('Please sign in first.');
      const order = await worker('/create-order', { method: 'POST', body: JSON.stringify({ plan }) });
      await loadRazorpay();
      const checkout = new Razorpay({
        key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
        name: 'DULEARN Studio', description: plan === 'monthly' ? 'Pro · 30 days' : 'Pro · 365 days',
        handler: async payment => {
          try {
            const verified = await worker('/verify-payment', { method: 'POST', body: JSON.stringify({
              razorpay_order_id: payment.razorpay_order_id,
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_signature: payment.razorpay_signature
            }) });
            subscription = verified.subscription;
            await refreshSubscription();
            alert('Payment verified by DULEARN server. Your plan status has been refreshed.');
          } catch (error) { alert('Payment verification pending: ' + error.message + '. Do not pay again until the status is checked.'); }
        },
        modal: { ondismiss: () => { status('Checkout closed. Your plan has not been changed unless payment is verified.'); } },
        theme: { color: '#2563eb' }
      });
      checkout.open();
    } catch (error) { alert(error.message); }
  }
  $('dlSignIn').addEventListener('click', async () => {
    try {
      const { data, error } = await client.auth.signInWithPassword({ email: $('dlEmail').value.trim(), password: $('dlPassword').value });
      if (error) throw error;
      showMember(data.session); await refreshSubscription();
    } catch (error) { alert(error.message); }
  });
  $('dlSignUp').addEventListener('click', async () => {
    try {
      const { error } = await client.auth.signUp({ email: $('dlEmail').value.trim(), password: $('dlPassword').value });
      if (error) throw error;
      alert('Account request submitted. If email confirmation is enabled, verify your email before signing in.');
    } catch (error) { alert(error.message); }
  });
  $('dlSignOut').addEventListener('click', async () => {
    try { const { error } = await client.auth.signOut(); if (error) throw error; showMember(null); }
    catch (error) { alert(error.message); }
  });
  $('dlRefresh').addEventListener('click', refreshSubscription);
  panel.querySelectorAll('[data-dl-plan]').forEach(button => button.addEventListener('click', () => upgrade(button.dataset.dlPlan)));

  function init() {
    if (!configured()) {
      $('dlIntro').textContent = 'Account UI is installed. Add the Supabase publishable/anon key and deployed Worker URL to activate sign-in and checkout.';
      $('dlAuth').hidden = false;
      $('dlSignIn').disabled = true; $('dlSignUp').disabled = true;
      panel.hidden = false;
      return;
    }
    if (!window.supabase?.createClient) {
      $('dlIntro').textContent = 'Could not load Supabase client. Check the network connection and reload.';
      return;
    }
    client = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    client.auth.getSession().then(({ data }) => {
      showMember(data.session);
      if (data.session) refreshSubscription();
    });
    client.auth.onAuthStateChange((_event, session) => {
      showMember(session);
      if (session) setTimeout(refreshSubscription, 0);
    });
  }
  init();
})();
