import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const GUIDE_SECTIONS = [
  {
    id: 'getting-started',
    category: 'Basics',
    icon: '👋',
    title: '1. Creating an Account',
    summary: 'How to sign up in under a minute with email or Google.',
    steps: [
      'Open the Register page from the top menu.',
      'Choose Email & Password to create a standard account, or click "Sign up with Google" to use your Google account.',
      'If using email, enter your name, email address, and a password (at least 6 characters).',
      'Once submitted, you are signed in automatically and taken to your Dashboard.',
    ],
    tip: 'Use an email address you can access right away in case you ever need to reset your password.',
  },
  {
    id: 'signing-in',
    category: 'Basics',
    icon: '🔓',
    title: '2. Signing In & Staying Signed In',
    summary: 'How login works and why refreshing the page keeps you signed in.',
    steps: [
      'Go to the Login page and enter the email and password you used when registering.',
      'If you signed up with Google, choose "Sign in with Google" instead.',
      'Your browser stores a secure, hidden session cookie so you stay signed in when you refresh the page.',
      'Click "Logout" in the top-right corner anytime you are on a shared or public device.',
    ],
    tip: 'If you see a "Too many login attempts" message, wait 15 minutes before trying again — this protects your account from guessing attacks.',
  },
  {
    id: 'password-reset',
    category: 'Passwords',
    icon: '📧',
    title: '3. Forgot Your Password?',
    summary: 'Steps to recover your account safely if you cannot remember your password.',
    steps: [
      'On the Login page, click "Forgot password?".',
      'Type your account email address and click "Send Reset Link".',
      'Check your email inbox (and your Spam or Junk folder) for the reset message.',
      'Click the link inside the email within 10 minutes and enter your new password.',
    ],
    tip: 'For privacy, the page shows the same confirmation message whether or not an email is registered.',
  },
  {
    id: 'profile-settings',
    category: 'Account',
    icon: '👤',
    title: '4. Editing Your Profile & Password',
    summary: 'Update your display name, phone number, bio, profile picture, or password.',
    steps: [
      'Sign in and open your Dashboard.',
      'Select "Edit Profile" on the left sidebar to change your name, phone, bio, or upload a profile picture.',
      'Select "Change Password" if you already know your current password and want a new one.',
      'Changing your password automatically signs out older sessions so only your current session stays active.',
    ],
    tip: 'Accounts created with Google Sign-In do not have a separate local password to change.',
  },
  {
    id: 'security-privacy',
    category: 'Safety',
    icon: '🛡️',
    title: '5. Security & Deleting Your Account',
    summary: 'How your account is protected and how permanent deletion works.',
    steps: [
      'Passwords are scrambled (hashed) before saving — nobody can read your plain password.',
      'Sessions use secure HTTP-only refresh cookies that rotate automatically, keeping login tokens out of browser localStorage.',
      'Rate limits pause repeated login, signup, password-reset, or delete requests to stop automated abuse.',
      'To delete your account forever, go to Dashboard → Danger Zone, check the confirmation box, and click "Delete My Account".',
    ],
    tip: 'Account deletion is permanent and removes your profile and active sessions immediately.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Why did I see "Too many login attempts" or "Too many requests"?',
    a: 'To protect accounts from automated guessing, the system temporarily pauses requests after several tries in a short window. Wait about 15 minutes and try again carefully.',
  },
  {
    q: 'I asked for a password reset link, why did nothing appear on the screen?',
    a: 'For security, reset links are never shown directly on the webpage or in API responses. They are only sent to your email address. Check your inbox and spam folder, and make sure you use the link within 10 minutes.',
  },
  {
    q: 'Will I be logged out if I refresh the browser tab?',
    a: 'No. When you refresh, the app checks a secure HTTP-only cookie with the server and quietly restores your session without storing sensitive tokens in localStorage.',
  },
  {
    q: 'Can I use Google Sign-In and email/password with the same email?',
    a: 'If your Google account has a verified email matching your existing account, signing in with Google links it automatically. Otherwise, use the method you originally registered with.',
  },
  {
    q: 'What happens when I click Logout?',
    a: 'Clicking Logout tells the server to cancel your current refresh session and clears your browser session cookie right away.',
  },
];

const CATEGORIES = ['All', 'Basics', 'Passwords', 'Account', 'Safety'];

const DocsPage = () => {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [showTechDetails, setShowTechDetails] = useState(false);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GUIDE_SECTIONS.filter((section) => {
      const matchesCategory =
        activeCategory === 'All' || section.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        section.title.toLowerCase().includes(q) ||
        section.summary.toLowerCase().includes(q) ||
        section.steps.some((step) => step.toLowerCase().includes(q)) ||
        section.tip.toLowerCase().includes(q)
      );
    });
  }, [search, activeCategory]);

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="docs-page">
      <header className="docs-header">
        <span className="docs-badge">Simple User Guide</span>
        <h1>How to Use This App</h1>
        <p className="docs-subtitle">
          New here or not sure where to start? This plain-language guide walks
          you through signing up, logging in, resetting passwords, and keeping
          your account safe.
        </p>

        <div className="docs-actions">
          {user ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Go to My Dashboard
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn btn-primary btn-sm">
                Create an Account
              </Link>
              <Link to="/login" className="btn btn-outline btn-sm">
                Sign In
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Search & Category Filters */}
      <section className="docs-controls" aria-label="Search documentation">
        <div className="form-group">
          <label htmlFor="docs-search">Search this guide</label>
          <input
            id="docs-search"
            type="search"
            placeholder="Search e.g. password, Google, cookie, delete…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="docs-pills" role="group" aria-label="Filter by topic">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`docs-pill ${activeCategory === category ? 'active' : ''}`}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {/* Step-by-Step Guide Cards */}
      <section className="docs-grid" aria-label="Step-by-step guides">
        {filteredSections.length === 0 ? (
          <div className="docs-empty">
            <p>No guide sections matched "{search}".</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSearch('');
                setActiveCategory('All');
              }}
            >
              Reset filter
            </button>
          </div>
        ) : (
          filteredSections.map((section) => (
            <article key={section.id} id={section.id} className="docs-card">
              <div className="docs-card-header">
                <span className="docs-icon" aria-hidden="true">
                  {section.icon}
                </span>
                <div>
                  <span className="docs-category-tag">{section.category}</span>
                  <h2>{section.title}</h2>
                </div>
              </div>
              <p className="docs-card-summary">{section.summary}</p>
              <ol className="docs-steps">
                {section.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
              <div className="docs-callout">
                <strong>Helpful tip:</strong> {section.tip}
              </div>
            </article>
          ))
        )}
      </section>

      {/* Frequently Asked Questions */}
      <section className="docs-faq" aria-label="Common questions">
        <h2>Common Questions (FAQ)</h2>
        {filteredFaqs.length === 0 ? (
          <p className="docs-muted">No FAQ items matched your search.</p>
        ) : (
          <div className="faq-list">
            {filteredFaqs.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.q} className="faq-item">
                  <button
                    type="button"
                    className="faq-question"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <span aria-hidden="true">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && <p className="faq-answer">{item.a}</p>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Optional Technical Reference for Developers */}
      <section className="docs-tech">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          aria-expanded={showTechDetails}
          onClick={() => setShowTechDetails((prev) => !prev)}
        >
          {showTechDetails
            ? 'Hide Technical Reference'
            : 'For Developers: View Technical & API Summary'}
        </button>

        {showTechDetails && (
          <div className="docs-tech-box">
            <h3>How Authentication Works Under the Hood</h3>
            <ul>
              <li>
                <strong>Short-lived Access JWT:</strong> Kept only in React
                application memory (never <code>localStorage</code>) and sent in{' '}
                <code>Authorization: Bearer &lt;token&gt;</code>.
              </li>
              <li>
                <strong>Rotating Refresh Cookie:</strong> Stored as an{' '}
                <code>HttpOnly</code> cookie scoped to <code>/api/auth</code>{' '}
                and rotated via <code>POST /api/auth/refresh</code> with reuse
                detection.
              </li>
              <li>
                <strong>Rate Limiting:</strong> Applied to login, registration,
                Google sign-in, password reset, refresh, password change, and
                account deletion endpoints.
              </li>
              <li>
                <strong>Password Reset Privacy:</strong>{' '}
                <code>POST /api/auth/forgot-password</code> returns only a
                generic confirmation message and never exposes reset URLs or
                tokens in API responses.
              </li>
            </ul>
          </div>
        )}
      </section>
    </div>
  );
};

export default DocsPage;
