import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock3,
  Hourglass,
  Inbox,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { capsuleApi } from './api/capsules';
import CapsuleForm from './components/CapsuleForm';
import CapsuleCard from './components/CapsuleCard';
import CapsuleDialog from './components/CapsuleDialog';

export default function App() {
  const [capsules, setCapsules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('all');
  const [now, setNow] = useState(Date.now());
  const [busyId, setBusyId] = useState(null);
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    let active = true;
    capsuleApi
      .list()
      .then((items) => {
        if (active) setCapsules(items);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      setCapsules(await capsuleApi.list());
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  async function create(input) {
    const capsule = await capsuleApi.create(input);
    setCapsules((previous) => [capsule, ...previous]);
    setFilter('all');
    setNotice('Capsule sealed. Something to look forward to.');
  }

  async function open(capsule) {
    setBusyId(capsule._id);
    setError('');
    try {
      setDialog({ capsule: await capsuleApi.open(capsule._id), deleting: false });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusyId(null);
    }
  }

  async function remove() {
    const id = dialog.capsule._id;
    setBusyId(id);
    setError('');
    try {
      await capsuleApi.remove(id);
      setCapsules((previous) => previous.filter((item) => item._id !== id));
      setDialog(null);
      setNotice('Capsule deleted. There is always room for a new memory.');
    } catch (failure) {
      setDialog(null);
      setError(failure.message);
    } finally {
      setBusyId(null);
    }
  }

  const lockedCount = capsules.filter((item) => new Date(item.unlockDate).getTime() > now).length;
  const readyCount = capsules.length - lockedCount;
  const visible = capsules.filter(
    (item) =>
      filter === 'all' ||
      (filter === 'sealed'
        ? new Date(item.unlockDate).getTime() > now
        : new Date(item.unlockDate).getTime() <= now),
  );

  return (
    <>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Time Capsule home">
          <span className="brand-mark">
            <Hourglass size={21} strokeWidth={1.7} />
          </span>
          timecapsule<span className="brand-dot">.</span>
        </a>
        <span className="header-note">
          <span className="little-star">✳</span> A little gift to your future self
        </span>
        <a className="header-action" href="#compose-heading">
          Write a capsule <Plus size={15} />
        </a>
      </header>
      <main className="page-shell">
        <section className="hero" aria-labelledby="hero-heading">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-line" />
              KEEP A PIECE OF TODAY
            </span>
            <h1 id="hero-heading">
              Some words are
              <br />
              worth <em>waiting for.</em>
            </h1>
            <p>
              Capture a thought. Pick a moment in the future.
              <br className="desktop-break" /> Let time take care of the rest.
            </p>
            <div className="hero-note">
              <Clock3 size={14} />
              Made for the person you’re becoming.
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <span className="art-spark spark-one">✳</span>
            <span className="art-spark spark-two">✧</span>
            <span className="art-dot dot-one" />
            <span className="art-dot dot-two" />
            <div className="floating-label">
              <Sparkles size={13} />A moment, kept.
            </div>
            <div className="envelope">
              <div className="letter-peek">
                <span>Dear future me,</span>
                <i />
                <i />
                <i />
              </div>
              <div className="envelope-front" />
              <div className="wax-seal">
                <Hourglass size={25} strokeWidth={1.5} />
              </div>
            </div>
            <span className="art-caption">To be opened when the time is right.</span>
          </div>
        </section>
        <div className="workspace">
          <CapsuleForm onCreate={create} />
          <section className="collection" aria-labelledby="collection-heading">
            <div className="collection-heading">
              <div>
                <div className="heading-with-count">
                  <h2 id="collection-heading">Your little time machine</h2>
                  <span className="count-pill">{capsules.length}</span>
                </div>
                <p>Memories in the making. All in their own time.</p>
              </div>
              <button
                className="icon-button refresh-button"
                aria-label="Refresh capsules"
                title="Refresh capsules"
                onClick={refresh}
                disabled={loading}
              >
                <RefreshCw size={17} className={loading ? 'spinning' : ''} />
              </button>
            </div>
            <div className="collection-toolbar">
              <div className="filters" aria-label="Filter capsules">
                {[
                  ['all', 'All capsules'],
                  ['sealed', 'Sealed'],
                  ['ready', 'Ready to open'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setFilter(value)}
                    aria-pressed={filter === value}
                    className={filter === value ? 'active' : ''}
                  >
                    {label}
                    {value === 'ready' && readyCount > 0 && <span>{readyCount}</span>}
                  </button>
                ))}
              </div>
              <span className="live-indicator">
                <i />
                LIVE
              </span>
            </div>
            {error && (
              <div className="error-banner" role="alert">
                {error}
                <button onClick={refresh} disabled={loading}>
                  Retry
                </button>
              </div>
            )}
            {notice && (
              <div className="success-banner" role="status">
                <Check size={15} />
                {notice}
                <button aria-label="Dismiss notification" onClick={() => setNotice('')}>
                  ×
                </button>
              </div>
            )}
            <div className="capsule-list" aria-busy={loading}>
              {loading ? (
                <div className="empty-state">
                  <RefreshCw size={26} className="spinning" />
                  <h3>Gathering your moments…</h3>
                </div>
              ) : visible.length ? (
                visible.map((capsule) => (
                  <CapsuleCard
                    key={capsule._id}
                    capsule={capsule}
                    now={now}
                    busy={busyId === capsule._id}
                    onOpen={open}
                    onDelete={(item) => setDialog({ capsule: item, deleting: true })}
                  />
                ))
              ) : (
                <div className="empty-state">
                  <span className="empty-icon">
                    <Inbox size={29} strokeWidth={1.3} />
                  </span>
                  <span className="eyebrow">A LITTLE SPACE FOR POSSIBILITY</span>
                  <h3>
                    {filter === 'all'
                      ? 'Your story starts with a note.'
                      : filter === 'ready'
                        ? 'A little patience, a little magic.'
                        : 'Nothing sealed. Yet.'}
                  </h3>
                  <p>
                    {filter === 'all'
                      ? 'A small win. A big dream. Something you don’t want to forget. Send it to your future self.'
                      : filter === 'ready'
                        ? 'Your capsules will appear here when their time arrives.'
                        : 'Write something today and give tomorrow a surprise.'}
                  </p>
                  {filter === 'all' && (
                    <a href="#title">
                      Write your first capsule <ArrowUpRight size={15} />
                    </a>
                  )}
                </div>
              )}
            </div>
            <div className="collection-footer">
              <span>
                <span className="small-dot" />
                {lockedCount} sealed · {readyCount} ready to open
              </span>
              <span>Time does the unwrapping.</span>
            </div>
            <aside className="thought">
              <span>“</span>
              <p>
                One day, you’ll look back and realize
                <br />
                these were the little things that mattered.
              </p>
              <span className="thought-spark">✳</span>
            </aside>
          </section>
        </div>
        <footer className="site-footer">
          <span>Made for moments that matter.</span>
          <span>WRITE NOW. OPEN LATER.</span>
          <span>
            Take your time <Hourglass size={13} />
          </span>
        </footer>
      </main>
      {dialog && (
        <CapsuleDialog
          capsule={dialog.capsule}
          deleting={dialog.deleting}
          onClose={() => setDialog(null)}
          onConfirm={remove}
          busy={busyId === dialog.capsule._id}
        />
      )}
    </>
  );
}
