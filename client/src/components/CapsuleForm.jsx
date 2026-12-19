import { useState } from 'react';
import { ArrowUpRight, CalendarDays, LockKeyhole, PenLine, Zap } from 'lucide-react';

export default function CapsuleForm({ onCreate }) {
  const [values, setValues] = useState({ title: '', message: '', unlockDate: '' });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [quickOption, setQuickOption] = useState(null);

  function update(field, value) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: '' }));
    setApiError('');
  }

  function chooseQuick(minutes) {
    update('unlockDate', '');
    setQuickOption(minutes);
  }

  async function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!values.title.trim()) nextErrors.title = 'Give your capsule a title.';
    else if (values.title.trim().length > 100)
      nextErrors.title = 'Keep the title to 100 characters or fewer.';
    if (!values.message.trim()) nextErrors.message = 'Write a message for your future self.';
    else if (values.message.length > 1000)
      nextErrors.message = 'Keep the message to 1,000 characters or fewer.';
    const submittedAt = Date.now();
    const unlockDate =
      quickOption === null
        ? new Date(`${values.unlockDate}+05:30`)
        : new Date(submittedAt + quickOption * 60000);
    if (!Number.isFinite(unlockDate.getTime()))
      nextErrors.unlockDate = 'Choose an unlock date and time.';
    else if (unlockDate.getTime() <= submittedAt)
      nextErrors.unlockDate = 'The unlock date must be in the future.';
    setErrors(nextErrors);
    setApiError('');
    if (Object.keys(nextErrors).length) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: values.title.trim(),
        message: values.message,
        unlockDate: unlockDate.toISOString(),
      });
      setValues({ title: '', message: '', unlockDate: '' });
      setQuickOption(null);
    } catch (error) {
      setErrors(error.fields || {});
      setApiError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  const fieldError = (field) =>
    errors[field] && (
      <span className="field-error" id={`${field}-error`}>
        {errors[field]}
      </span>
    );
  return (
    <section className="compose-panel" aria-labelledby="compose-heading">
      <div className="section-heading">
        <span className="icon-tile">
          <PenLine size={19} />
        </span>
        <div>
          <h2 id="compose-heading">Dear future me,</h2>
          <p>A thought today. A surprise tomorrow.</p>
        </div>
      </div>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={submitting}>
          <div className="field">
            <label htmlFor="title">
              Give it a title <span>01</span>
            </label>
            <input
              id="title"
              placeholder="A little reminder for later"
              value={values.title}
              maxLength={100}
              onChange={(event) => update('title', event.target.value)}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? 'title-error' : undefined}
              required
            />
            {fieldError('title')}
          </div>
          <div className="field">
            <label htmlFor="message">
              Your message <span>02</span>
            </label>
            <textarea
              id="message"
              placeholder="What do you want your future self to remember? A dream, a feeling, a tiny everyday moment…"
              rows={6}
              value={values.message}
              maxLength={1000}
              onChange={(event) => update('message', event.target.value)}
              aria-invalid={!!errors.message}
              aria-describedby={`message-count${errors.message ? ' message-error' : ''}`}
              required
            />
            <div className="message-meta">
              <span>Make it a moment worth keeping.</span>
              <span id="message-count">{values.message.length}/1000</span>
            </div>
            {fieldError('message')}
          </div>
          <div className="field">
            <label htmlFor="unlockDate">
              Open it on (IST) <span>03</span>
            </label>
            <div className="date-input">
              <CalendarDays size={17} />
              <input
                id="unlockDate"
                type="datetime-local"
                step="1"
                value={values.unlockDate}
                onChange={(event) => {
                  update('unlockDate', event.target.value);
                  setQuickOption(null);
                }}
                aria-invalid={!!errors.unlockDate}
                aria-describedby={`date-hint${errors.unlockDate ? ' unlockDate-error' : ''}`}
                required={quickOption === null}
              />
            </div>
            <div className="quick-options" aria-label="Quick unlock date">
              <button
                type="button"
                className={quickOption === 1 ? 'selected' : ''}
                aria-pressed={quickOption === 1}
                onClick={() => chooseQuick(1)}
              >
                <Zap size={13} />1 minute
              </button>
              <button
                type="button"
                className={quickOption === 1440 ? 'selected' : ''}
                aria-pressed={quickOption === 1440}
                onClick={() => chooseQuick(1440)}
              >
                Tomorrow
              </button>
              <button
                type="button"
                className={quickOption === 10080 ? 'selected' : ''}
                aria-pressed={quickOption === 10080}
                onClick={() => chooseQuick(10080)}
              >
                In a week
              </button>
            </div>
            <span className="field-hint" id="date-hint">
              {quickOption === null
                ? 'India Standard Time (UTC+05:30). Try 1 minute for a little preview.'
                : `Opens ${quickOption === 1 ? '1 minute' : quickOption === 1440 ? '24 hours' : '7 days'} after you seal it.`}
            </span>
            {fieldError('unlockDate')}
          </div>
          {apiError && (
            <div className="error-banner" role="alert">
              {apiError}
            </div>
          )}
          <button className="primary-button seal-button" type="submit">
            <LockKeyhole size={16} />
            {submitting ? 'Sealing your capsule…' : 'Seal this capsule'}
            <ArrowUpRight size={18} />
          </button>
        </fieldset>
      </form>
      <p className="form-footnote">
        <LockKeyhole size={12} />
        Once sealed, the message stays hidden until its time.
      </p>
    </section>
  );
}
