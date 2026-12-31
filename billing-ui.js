/* DULEARN Studio account and billing UI.
 * Configure the public Supabase publishable/anon key and deployed Worker URL below.
 * Never put a Supabase service-role key or Razorpay secret in this browser file.
 */
(() => {
  'use strict';
  const CONFIG = {
    supabaseUrl: 'https://yevwuyxquyamolhvmdw.supabase.co',
    supabaseAnonKey: 'sb_publishable_XncyYKH6D6FaZDFriqNdcQ_HH9tdPDi',
    workerUrl: 'PASTE_DULEARN_WORKER_URL_HERE'
  };
  const configured = () =>
    CONFIG.supabaseUrl.startsWith('https://') &&
    CONFIG.supabaseAnonKey &&
    !CONFIG.supabaseAnonKey.includes('PASTE_');

  const style = document.createElement('style');
  style.textContent = `
    #dlAccountLauncher{position:fixed;right:16px;top:16px;z-index:10020;border:0;background:#17345a;color:#fff;border-radius:999px;padding:9px 15px;font-weight:700;box-shadow:0 4px 14px #0003;cursor:pointer}
    #dlAccountOverlay{position:fixed;inset:0;z-index:10019;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,18,32,.56);backdrop-filter:blur(3px)}
    #dlAccountOverlay[hidden],#dlAccountLauncher[hidden]{display:none}
    #dlAccountPanel{width:min(390px,100%);max-height:calc(100vh - 32px);overflow:auto;background:#fff;color:#172338;border:1px solid #e4eaf2;border-radius:20px;padding:22px;box-shadow:0 24px 70px #06152b55;font-family:inherit}
    #dlAccountPanel h2{font-size:21px;line-height:1.25;margin:0;font-weight:800;color:#15243a}
    #dlAccountPanel p{color:#65758b;font-size:13px;line-height:1.5;margin:7px 0 14px}
    #dlAccountPanel .dl-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px}
    #dlAccountPanel .dl-pill{font-size:11px;font-weight:700;padding:5px 9px;border-radius:999px;background:#eef4ff;color:#2453a6}
    #dlAccountPanel .dl-close{border:0;background:#f1f4f8;color:#536176;border-radius:50%;width:32px;height:32px;font-size:18px;cursor:pointer}
    #dlAccountPanel label{display:block;font-size:12px;font-weight:700;color:#40516a;margin:12px 0 5px}
    #dlAccountPanel input{box-sizing:border-box;width:100%;min-height:43px;padding:10px 12px;border:1px solid #d8e0ea;border-radius:10px;background:#fbfcfe;color:#172338;font-size:14px}
    #dlAccountPanel input:focus{outline:2px solid #b8d0ff;border-color:#5788e8}
    #dlAccountPanel .dl-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:13px}
    #dlAccountPanel button{cursor:pointer;font:inherit}
    #dlAccountPanel .dl-actions button{min-height:40px;padding:9px 14px;border:1px solid #d8e0ea;border-radius:10px;background:#f7f9fc;color:#34445b;font-weight:700}
    #dlAccountPanel .dl-primary{background:#245bd6!important;border:1px solid #245bd6!important;color:#fff!important}
    #dlAccountPanel #dlSignIn,#dlAccountPanel #dlSignUp{flex:1}
    #dlAccountPanel .dl-plan{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid #e3eaf3;border-radius:12px;padding:12px;margin:9px 0;background:#fbfcff}
    #dlAccountPanel .dl-plan b{display:block;font-size:14px;color:#1c2c43}
    #dlAccountPanel .dl-plan p{margin:3px 0 0;font-size:12px}
    #dlAccountPanel .dl-plan button{white-space:nowrap;padding:8px 10px;border-radius:9px;font-size:12px}
    #dlAccountPanel .dl-muted{font-size:11px;color:#8491a3;margin:13px 0 0}
    #dlAccountPanel #dlStatus{padding:11px 12px;border-radius:10px;background:#f0f6ff;color:#294d82;margin:12px 0;font-size:13px;line-height:1.45}
    body.recording #dlAccountLauncher,body.recording #dlAccountOverlay{display:none!important}
    @media(max-width:600px){#dlAccountLauncher{top:8px;right:8px;padding:7px 11px;font-size:12px}#dlAccountPanel{padding:18px;border-radius:16px}}
  `;
  document.head.appendChild(style);

  const launcher = document.createElement('button');
  launcher.id = 'dlAccountLauncher';
  launcher.type = 'button';
  launcher.textContent = 'Account · Free';
  const overlay = document.createElement('div');
  overlay.id = 'dlAccountOverlay';
  overlay.hidden = true;
  const panel = document.createElement('section');
  panel.id = 'dlAccountPanel';
  panel.setAttribute('aria-label', 'DULEARN account and subscription');
  panel.innerHTML = `
    <div class="dl-head"><h2>DULEARN Account</h2><button class="dl-close" id="dlClose" type="button" aria-label="Close">×</button></div>
    <p id="dlIntro">Free plan is ready. Sign in is required only when you choose Pro.</p>
    <div id="dlAuth" hidden>
      <label for="dlEmail">Email address</label><input id="dlEmail" type="email" autocomplete="email" placeholder="you@example.com">
      <label for="dlPassword">Password</label><input id="dlPassword" type="password" autocomplete="current-password" placeholder="Enter your password">
      <div class="dl-actions"><button class="dl-primary" id="dlSignIn" type="button">Sign in</button><button id="dlSignUp" type="button">Create account</button></div>
    </div>
    <div id="dlMember">
      <div id="dlStatus">Checking your plan…</div>
      <div class="dl-plan"><div><b>Free · ₹0</b><p>Basic studio with DULEARN watermark</p></div><span class="dl-pill">Current option</span></div>
      <div class="dl-plan"><div><b>Pro Monthly · ₹99</b><p>30 days · No watermark</p></div><button class="dl-primary" type="button" data-dl-plan="monthly">Choose</button></div>
      <div class="dl-plan"><div><b>Pro Yearly · ₹499</b><p>365 days · Best value</p></div><button class="dl-primary" type="button" data-dl-plan="yearly">Choose</button></div>
      <div class="dl-actions"><button id="dlRefresh" type="button">Refresh plan</button><button id="dlSignOut" type="button">Sign out</button></div>
    </div>
    <p class="dl-muted" id="dlFoot">Secure payment · Pro starts only after server verification. No auto-renewal.</p>
  `;
  overlay.appendChild(panel);
  document.body.append(launcher, overlay);
  const $ = id => document.getElementById(id);
  const status = message => { $('dlStatus').textContent = message; };
  const setPlan = plan => { const verifiedPlan = plan === 'pro' ? 'pro' : 'free'; launcher.textContent = 'Account · ' + (verifiedPlan === 'pro' ? 'Pro' : 'Free'); document.body.dataset.dulearnPlan = verifiedPlan; document.dispatchEvent(new CustomEvent('dulearn:planchange', { detail: { plan: verifiedPlan } })); };
  launcher.addEventListener('click', () => { overlay.hidden = !overlay.hidden; });
  $('dlClose').addEventListener('click', () => { overlay.hidden = true; });
  overlay.addEventListener('click', event => { if (event.target === overlay) overlay.hidden = true; });

  let client = null, currentSession = null, subscription = null, pendingPlan = null;
  function showMember(session) {
    currentSession = session;
    $('dlAuth').hidden = true;
    $('dlMember').hidden = false;
    $('dlIntro').textContent = session ? session.user.email : 'Free plan is ready. Sign in is required only when you choose Pro.';
    if (!session) { setPlan('free'); status('Free plan · use the Studio without creating an account.'); }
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
      if (!currentSession) {
        pendingPlan = plan;
        $('dlAuth').hidden = false;
        $('dlIntro').textContent = 'Sign in or create an account to continue with Pro ' + (plan === 'monthly' ? 'Monthly' : 'Yearly') + '.';
        $('dlEmail').focus();
        return;
      }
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
      if (pendingPlan) { const plan = pendingPlan; pendingPlan = null; await upgrade(plan); }
    } catch (error) { alert(error.message); }
  });
  $('dlSignUp').addEventListener('click', async () => {
    try {
      const { error } = await client.auth.signUp({ email: $('dlEmail').value.trim(), password: $('dlPassword').value });
      if (error) throw error;
      alert('Account request submitted. If email confirmation is enabled, verify your email, then sign in and choose your Pro plan.');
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
      $('dlIntro').textContent = 'Free plan is available. Pro checkout will activate after the billing Worker is configured.';
      $('dlAuth').hidden = true;
      $('dlSignIn').disabled = true; $('dlSignUp').disabled = true;
      status('Free plan · no login required. Pro checkout is not configured yet.');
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
