import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value || 0);
const id = (item) => item?._id || item?.id;

function settle(members, expenses) {
  const paid = new Map(members.map((name) => [name, 0]));
  const total = expenses.reduce((sum, item) => { if (paid.has(item.paidBy)) paid.set(item.paidBy, paid.get(item.paidBy) + Number(item.amount)); return sum + Number(item.amount); }, 0);
  const rows = members.map((name) => ({ name, balance: (paid.get(name) || 0) - (members.length ? total / members.length : 0) }));
  const owes = rows.filter((x) => x.balance < -0.005).map((x) => ({ ...x, balance: -x.balance })).sort((a, b) => b.balance - a.balance);
  const gets = rows.filter((x) => x.balance > 0.005).map((x) => ({ ...x })).sort((a, b) => b.balance - a.balance);
  const transfers = [];
  for (let d = 0, c = 0; d < owes.length && c < gets.length;) {
    const amount = Math.min(owes[d].balance, gets[c].balance);
    transfers.push({ from: owes[d].name, to: gets[c].name, amount });
    owes[d].balance -= amount; gets[c].balance -= amount;
    if (owes[d].balance < 0.005) d++;
    if (gets[c].balance < 0.005) c++;
  }
  return { total, share: members.length ? total / members.length : 0, rows, transfers };
}

function Auth({ onAuth }) {
  const [registering, setRegistering] = useState(false);
  const [fields, setFields] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const result = registering ? await api.auth.register(fields) : await api.auth.login(fields);
      localStorage.setItem('spliteasy-token', result.token); onAuth(result.user);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}>
    <a className="brand auth-brand" href="#"><span className="brand-mark">s</span><span>split<span className="brand-light">easy</span></span></a>
    <p className="eyebrow"><span className="eyebrow-line"/> YOUR SHARED SPACE</p><h1>{registering ? 'Create your account' : 'Welcome back'}</h1><p className="subhead">Sign in to keep your groups and expenses together.</p>
    {registering && <label className="field-label">YOUR NAME<input className="input" autoComplete="name" value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} required maxLength="60" /></label>}
    <label className="field-label">EMAIL<input className="input" type="email" autoComplete="email" value={fields.email} onChange={(e) => setFields({ ...fields, email: e.target.value })} required /></label>
    <label className="field-label">PASSWORD<input className="input" type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={fields.password} onChange={(e) => setFields({ ...fields, password: e.target.value })} required minLength={registering ? 8 : undefined} maxLength="128" /></label>
    {error && <div className="alert" role="alert">{error}</div>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}</button>
    <p className="auth-switch">{registering ? 'Already have an account?' : 'New to SplitEasy?'} <button type="button" onClick={() => { setRegistering(!registering); setError(''); }}> {registering ? 'Sign in' : 'Create an account'}</button></p>
  </form></main>;
}

function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [memberNames, setMemberNames] = useState('');
  const [expense, setExpense] = useState({ description: '', amount: '', paidBy: '' });
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signOut = useCallback(() => { localStorage.removeItem('spliteasy-token'); setUser(null); setGroups([]); setActiveGroup(null); }, []);
  useEffect(() => {
    const unauthorized = () => signOut(); window.addEventListener('spliteasy:unauthorized', unauthorized);
    (async () => { if (localStorage.getItem('spliteasy-token')) { try { const data = await api.auth.me(); setUser(data.user); } catch { signOut(); } } setReady(true); })();
    return () => window.removeEventListener('spliteasy:unauthorized', unauthorized);
  }, [signOut]);
  const reloadGroups = useCallback(async () => setGroups(await api.groups.list()), []);
  useEffect(() => { if (user) reloadGroups().catch((e) => setError(e.message)); }, [user, reloadGroups]);
  const openGroup = async (group) => { setError(''); setActiveGroup(group); setEditing(null); setExpense({ description: '', amount: '', paidBy: group.members[0] || '' }); try { setExpenses(await api.groups.expenses(id(group))); } catch (e) { setError(e.message); } };
  const summary = useMemo(() => settle(activeGroup?.members || [], expenses), [activeGroup, expenses]);

  async function createGroup(event) {
    event.preventDefault(); setError(''); const members = [...new Map(memberNames.split(/[\n,]/).map((x) => x.trim()).filter(Boolean).map((x) => [x.toLowerCase(), x])).values()];
    setBusy(true); try { const group = await api.groups.create({ name: groupName, members }); setGroupName(''); setMemberNames(''); await reloadGroups(); await openGroup(group); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function deleteGroup(group) {
    if (!window.confirm(`Delete “${group.name}” and all its expenses?`)) return;
    try { await api.groups.remove(id(group)); if (id(group) === id(activeGroup)) setActiveGroup(null); await reloadGroups(); } catch (e) { setError(e.message); }
  }
  async function saveExpense(event) {
    event.preventDefault(); if (!activeGroup) return;
    const payload = { description: expense.description.trim(), amount: Number(expense.amount), paidBy: expense.paidBy };
    try {
      if (editing) await api.groups.updateExpense(id(activeGroup), editing, payload); else await api.groups.addExpense(id(activeGroup), payload);
      setExpenses(await api.groups.expenses(id(activeGroup))); setExpense({ description: '', amount: '', paidBy: activeGroup.members[0] || '' }); setEditing(null);
    } catch (e) { setError(e.message); }
  }
  async function removeExpense(item) { try { await api.groups.removeExpense(id(activeGroup), id(item)); setExpenses(await api.groups.expenses(id(activeGroup))); } catch (e) { setError(e.message); } }

  if (!ready) return <div className="auth-shell">Loading SplitEasy…</div>;
  if (!user) return <Auth onAuth={setUser} />;
  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#"><span className="brand-mark">s</span><span>split<span className="brand-light">easy</span></span></a><div className="side-label">YOUR SPACE</div>
      <button className={`nav-item ${!activeGroup ? 'active' : ''}`} onClick={() => setActiveGroup(null)}><span className="nav-icon">▦</span>My groups <span className="nav-count">{groups.length}</span></button>
      {groups.map((g) => <button key={id(g)} className={`nav-item ${id(g) === id(activeGroup) ? 'active' : ''}`} onClick={() => openGroup(g)}><span className="nav-icon">♧</span>{g.name}</button>)}
      <div className="side-bottom"><div className="help-icon">?</div><div><strong>{user.name}</strong><p>{user.email}</p></div></div><div className="side-foot"><button className="text-button" onClick={signOut}>Log out ↗</button></div>
    </aside>
    <main className="main-content"><header className="topbar"><div className="breadcrumb">My groups {activeGroup && <> <span>/</span> <strong>{activeGroup.name}</strong></>}</div><div className="profile"><span className="avatar">{user.name[0]?.toUpperCase()}</span>{user.name}</div></header>
      <section className="page-wrap"><p className="eyebrow"><span className="eyebrow-line"/>{activeGroup ? ' YOUR GROUP' : ' YOUR GROUPS'}</p>
        {error && <div className="alert" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
        {!activeGroup ? <><div className="hero-row"><div><h1>Your groups</h1><p className="subhead">Create a shared space and keep the math simple.</p></div></div>
          <div className="dashboard-grid group-dashboard"><section className="card expense-card"><div className="section-heading"><div><h2>Create a group</h2><p>Add 2–6 members to get started.</p></div></div><form className="expense-form" onSubmit={createGroup}><label className="field-label">GROUP NAME</label><input className="input" value={groupName} onChange={(e) => setGroupName(e.target.value)} required maxLength="60" placeholder="Weekend trip"/><label className="field-label spaced-label">MEMBERS <small>comma or line separated, 2–6 people</small></label><textarea className="input members-input" value={memberNames} onChange={(e) => setMemberNames(e.target.value)} required placeholder={'You, Alex, Jamie'} /><button className="primary-button add-expense" disabled={busy}>{busy ? 'Creating…' : '＋ Create group'}</button></form></section>
          <section className="card balance-card"><div className="section-heading"><div><h2>Your groups <span className="muted-count">{groups.length}</span></h2><p>Open a group to see expenses and balances.</p></div></div><div className="group-list">{groups.length ? groups.map((g) => <div className="group-row" key={id(g)}><button onClick={() => openGroup(g)}><strong>{g.name}</strong><span>{g.members.join(' · ')}</span></button><button className="delete-expense" onClick={() => deleteGroup(g)} aria-label={`Delete ${g.name}`}>×</button></div>) : <div className="empty-note">No groups yet. Create your first one.</div>}</div></section></div>
        </> : <><div className="hero-row"><div><h1>{activeGroup.name}</h1><p className="subhead">{activeGroup.members.join(' · ')} · equal split</p></div><button className="outline-button" onClick={() => setActiveGroup(null)}>← All groups</button></div>
          <section className="card people-card"><div className="section-heading"><div><h2>The crew <span className="muted-count">{activeGroup.members.length} people</span></h2><p>Members in this group.</p></div></div><div className="people-list">{activeGroup.members.map((name, i) => <div className="person-chip" key={name}><span className="person-avatar" style={{ background: ['#e6f0df','#f9eadf','#e7eef8','#f0e9f7','#f8e9e9','#e5f1ef'][i] }}>{name.split(/\s+/).map((x) => x[0]).join('').slice(0,2).toUpperCase()}</span>{name}</div>)}</div></section>
          <div className="dashboard-grid"><section className="card expense-card"><div className="section-heading"><div><h2>Expenses <span className="muted-count">{expenses.length} items</span></h2><p>Every little thing, in one place.</p></div></div><form className="expense-form" onSubmit={saveExpense}><label className="field-label">WHAT WAS IT?</label><input className="input" value={expense.description} onChange={(e) => setExpense({ ...expense, description: e.target.value })} required maxLength="60" placeholder="Dinner"/><div className="form-row"><div className="field-grow"><label className="field-label">TOTAL AMOUNT</label><div className="money-input"><span>₹</span><input type="number" min="0.01" step="0.01" value={expense.amount} onChange={(e) => setExpense({ ...expense, amount: e.target.value })} required/></div></div><div className="field-grow"><label className="field-label">PAID BY</label><select className="input" value={expense.paidBy} onChange={(e) => setExpense({ ...expense, paidBy: e.target.value })}>{activeGroup.members.map((m) => <option key={m}>{m}</option>)}</select></div></div><button className="primary-button add-expense">{editing ? 'Save changes' : '＋ Add expense'}</button>{editing && <button className="cancel-edit" type="button" onClick={() => { setEditing(null); setExpense({ description: '', amount: '', paidBy: activeGroup.members[0] }); }}>Cancel</button>}</form>
            <div className="expense-list">{expenses.length ? expenses.map((item) => <div className="expense-row" key={id(item)}><div className="expense-symbol">▤</div><div className="expense-main"><div className="expense-name">{item.description}</div><div className="expense-meta">Paid by {item.paidBy} · {new Date(item.date).toLocaleDateString('en-IN')}</div></div><div className="expense-value">{money(item.amount)}</div><button className="edit-person" onClick={() => { setEditing(id(item)); setExpense({ description: item.description, amount: String(item.amount), paidBy: item.paidBy }); }}>✎</button><button className="delete-expense" onClick={() => removeExpense(item)}>×</button></div>) : <div className="empty-note">Your expenses will appear here.</div>}</div>
          </section><section className="card balance-card"><div className="section-heading"><div><h2>The breakdown</h2><p>Everyone’s share, at a glance.</p></div></div><div className="total-block"><span className="field-label">TOTAL SPENT</span><div className="total-amount">{money(summary.total)}</div><span className="total-caption">Across {expenses.length} expenses</span></div><div className="shares-heading"><span>PERSON</span><span>SHARE</span></div>{summary.rows.map((row) => <div className="share-row" key={row.name}><div className="share-person">{row.name}<span className={`net-tag ${row.balance > .005 ? 'owed' : row.balance < -.005 ? 'owes' : ''}`}>{row.balance > .005 ? `gets back ${money(row.balance)}` : row.balance < -.005 ? `owes ${money(-row.balance)}` : 'all square'}</span></div><span className="share-value">{money(summary.share)}</span></div>)}<div className="settle-section"><div className="settle-title">SETTLE UP</div>{summary.transfers.length ? summary.transfers.map((t, i) => <div className="settle-row" key={i}><strong>{t.from}</strong><span>pays</span><strong>{t.to}</strong><span className="settle-amount">{money(t.amount)}</span></div>) : <div className="empty-note">Add expenses to see who owes whom.</div>}</div></section></div>
        </>}
      </section>
    </main>
  </div>;
}

export default App;
