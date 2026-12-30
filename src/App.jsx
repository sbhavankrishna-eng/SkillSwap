
import Profile from './Profile'
import Explore from './Explore'
import Requests from './Requests'
import Auth from './Auth'
import Dashboard from './Dashboard'
import Learning from './Learning'
import Chat from './Chat'

import './App.css'

function App() {
  return (
    <div className="app">

      {/* NAVBAR */}
      <nav className="navbar">
        <a href="#home" className="logo">
          <span className="logo-icon">S</span>
          Skill<span>Swap</span>
        </a>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#dashboard">Dashboard</a>
          <a href="#how-it-works">How it works</a>
          <a href="#explore">Explore</a>
          <a href="#requests">Requests</a>
          <a href="#learning">Learning</a>
          <a href="#chat">Chat</a>
          <a href="#auth">Login</a>
        </div>

        <a href="#profile" className="nav-button">
          My Profile <span>↗</span>
        </a>
      </nav>

      {/* HERO */}
      <section className="hero" id="home">

        <div className="hero-content">
          <div className="hero-label">
            <span className="live-dot"></span>
            THE FUTURE OF SKILL EXCHANGE
          </div>

          <h1>
            Your skills are
            <br />
            worth <span>sharing.</span>
          </h1>

          <p>
            Learn something new. Teach what you know.
            Connect with people who help you grow.
            Welcome to a smarter way of learning.
          </p>

          <div className="hero-buttons">
            <a href="#explore" className="primary-btn">
              Explore Skills <span>→</span>
            </a>

            <a href="#profile" className="secondary-btn">
              Create Your Profile
            </a>
          </div>

          <div className="hero-trust">
            <div className="trust-avatars">
              <span>👨‍💻</span>
              <span>👩‍🎨</span>
              <span>👨‍🏫</span>
            </div>
            <p>Learn together. Grow together.</p>
          </div>
        </div>

        <div className="hero-visual">
          <div className="glow-circle"></div>

          <div className="floating-card main-card">
            <div className="card-top">
              <span className="card-icon">✦</span>
              <span className="match-label">SKILL MATCH</span>
            </div>

            <h3>Perfect match found!</h3>
            <p>Someone has the skills you want to learn.</p>

            <div className="match-progress">
              <div className="progress-info">
                <span>Compatibility</span>
                <strong>94%</strong>
              </div>
              <div className="progress-track">
                <div className="progress-fill"></div>
              </div>
            </div>

            <div className="match-person">
              <div className="person-avatar">👩‍🎨</div>
              <div>
                <strong>Creative Partner</strong>
                <p>UI Design · Figma</p>
              </div>
              <span className="online-dot"></span>
            </div>
          </div>

          <div className="floating-card mini-card mini-one">
            <span>⚡</span>
            <div>
              <strong>Share skills</strong>
              <p>Teach what you know</p>
            </div>
          </div>

          <div className="floating-card mini-card mini-two">
            <span>🚀</span>
            <div>
              <strong>Keep growing</strong>
              <p>Learn something new</p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="features" id="how-it-works">
        <div className="section-label">WHY SKILLSWAP?</div>

        <h2>
          Knowledge grows when
          <span> shared.</span>
        </h2>

        <p className="section-description">
          A community where everyone has something to teach
          and something new to discover.
        </p>

        <div className="feature-grid">

          <div className="feature-card">
            <div className="feature-icon">✦</div>
            <h3>Share Your Skills</h3>
            <p>
              Turn your knowledge into an opportunity
              to help someone else.
            </p>
            <span className="feature-number">01</span>
          </div>

          <div className="feature-card">
            <div className="feature-icon">⌕</div>
            <h3>Discover Partners</h3>
            <p>
              Find people with skills that match
              your learning goals.
            </p>
            <span className="feature-number">02</span>
          </div>

          <div className="feature-card">
            <div className="feature-icon">↗</div>
            <h3>Grow Together</h3>
            <p>
              Exchange knowledge and build
              meaningful learning connections.
            </p>
            <span className="feature-number">03</span>
          </div>

        </div>
      </section>

      {/* DASHBOARD */}
      <div id="dashboard">
        <Dashboard />
      </div>

      {/* AUTHENTICATION */}
      <div id="auth">
        <Auth />
      </div>

      {/* PROFILE */}
      <div id="profile">
        <Profile />
      </div>

      {/* EXPLORE */}
      <Explore />

      {/* REQUESTS */}
      <Requests />

      {/* LEARNING WORKSPACE */}
      <Learning />

      {/* CHAT */}
      <Chat />

      {/* FOOTER */}
      <footer className="footer">
        <a href="#home" className="logo">
          <span className="logo-icon">S</span>
          Skill<span>Swap</span>
        </a>

        <p>Built for learners. Powered by sharing.</p>
        <span>© 2026 SkillSwap. All rights reserved.</span>
      </footer>

    </div>
  )
}

export default App
