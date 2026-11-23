import Checker from "@/components/Checker";
import Quiz from "@/components/Quiz";

export default function HomePage() {
  return (
    <>
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Signal home">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>
            signal<span className="brand-period">.</span>
          </span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#checker">Checker</a>
          <a href="#learn">Learn</a>
        </nav>
        <span className="privacy-pill">
          <span className="privacy-dot" /> Links stay unopened
        </span>
      </header>
      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-line" /> A moment before you click
            </p>
            <h1 id="hero-title">
              Something feel
              <br />
              off? <em>Check first.</em>
            </h1>
            <p className="hero-text">
              Paste a message or a link. Built-in checks and Groq point out common warning signs in plain language, so you can make a more informed choice.
            </p>
            <a className="hero-link" href="#checker">
              Check a message <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orb orb-one" />
            <div className="orb orb-two" />
            <div className="hero-card card-back">
              <span className="tiny-lock">⌑</span>
              <i />
              <i />
              <i />
            </div>
            <div className="hero-card card-front">
              <div className="card-top">
                <span className="card-icon">✳</span>
                <span className="card-label">SIGNAL CHECK</span>
                <span className="card-menu">···</span>
              </div>
              <div className="card-score">
                <strong>?</strong>
                <span>Take a closer look</span>
              </div>
              <div className="card-bars">
                <i />
                <i />
                <i />
              </div>
              <div className="card-footer">
                <span>Think before you tap</span>
                <span>↗</span>
              </div>
            </div>
            <span className="spark spark-a">✳</span>
            <span className="spark spark-b">✦</span>
            <span className="art-note">
              Your inbox
              <br />
              has a bodyguard.
            </span>
          </div>
        </section>
        <Checker />
        <section className="learn-section" id="learn" aria-labelledby="learn-title">
          <div className="learn-intro">
            <p className="eyebrow">A LITTLE KNOW-HOW GOES A LONG WAY</p>
            <h2 id="learn-title">Trust your pause.</h2>
            <p>
              Scams often work by making you feel rushed, lucky, or afraid. A few steady habits can help you spot the pressure.
            </p>
            <div className="learn-stamp" aria-hidden="true">
              STAY
              <br />
              CURIOUS
              <br />
              <span>✳</span>
            </div>
          </div>
          <div className="learn-content">
            <div className="tips-grid">
              <article className="tip-card">
                <span className="tip-number">01</span>
                <h3>Urgency is a tactic.</h3>
                <p>Pause when a message says “act now” or threatens to close an account. Contact the organisation through its official app or number.</p>
              </article>
              <article className="tip-card">
                <span className="tip-number">02</span>
                <h3>Never share an OTP.</h3>
                <p>Real banks and services won’t ask you to tell them a one-time code, password, or full card details over a message.</p>
              </article>
              <article className="tip-card">
                <span className="tip-number">03</span>
                <h3>Offers shouldn’t cost you.</h3>
                <p>Be wary of a job or internship that asks for a registration fee, deposit, or payment to secure a selection.</p>
              </article>
              <article className="tip-card">
                <span className="tip-number">04</span>
                <h3>Check the address.</h3>
                <p>Lookalike spellings and shortened links can hide where a link leads. Don’t click to find out; verify through a trusted channel.</p>
              </article>
            </div>
            <Quiz />
          </div>
        </section>
      </main>
      <footer>
        <a className="brand footer-brand" href="#top">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>
            signal<span className="brand-period">.</span>
          </span>
        </a>
        <p>An awareness aid, not a guarantee of safety. When in doubt, verify independently.</p>
        <a href="#top" className="back-top">
          Back to top ↑
        </a>
      </footer>
    </>
  );
}
