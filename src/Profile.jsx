
import { useState, useEffect } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from 'firebase/firestore'

import { auth, db } from './firebase'
import './Profile.css'

function Profile() {
  const [user, setUser] = useState(null)

  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [teach, setTeach] = useState('')
  const [learn, setLearn] = useState('')
  const [level, setLevel] = useState('Beginner')

  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return

      setUser(currentUser)
      setSaved(false)
      setError('')

      if (!currentUser) {
        setName('')
        setBio('')
        setTeach('')
        setLearn('')
        setLevel('Beginner')
        setLoading(false)
        return
      }

      setLoading(true)

      try {
        const profileRef = doc(db, 'profiles', currentUser.uid)
        const profileSnap = await getDoc(profileRef)

        if (!active) return

        if (profileSnap.exists()) {
          const data = profileSnap.data()

          setName(data.name || currentUser.displayName || '')
          setBio(data.bio || '')
          setTeach(data.teach || '')
          setLearn(data.learn || '')
          setLevel(data.level || 'Beginner')
        } else {
          setName(currentUser.displayName || '')
          setBio('')
          setTeach('')
          setLearn('')
          setLevel('Beginner')
        }
      } catch (err) {
        console.error('Profile loading error:', err)
        if (active) {
          setError('Unable to load your profile. Please refresh.')
        }
      } finally {
        if (active) setLoading(false)
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const teachSkills = teach
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

  const learnSkills = learn
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

  const checklist = [
    { label: 'Add your full name', completed: !!name.trim() },
    { label: 'Write your introduction', completed: !!bio.trim() },
    { label: 'Add teaching skills', completed: teachSkills.length > 0 },
    { label: 'Add learning skills', completed: learnSkills.length > 0 },
    { label: 'Select experience level', completed: !!level }
  ]

  const completedCount = checklist.filter(
    item => item.completed
  ).length

  const progress = Math.round(
    (completedCount / checklist.length) * 100
  )

  const handleChange = setter => event => {
    setter(event.target.value)
    setSaved(false)
    setError('')
  }

  async function saveProfile(e) {
    e.preventDefault()

    if (!user) {
      setError('Please log in before saving your profile.')
      return
    }

    if (!name.trim()) {
      setError('Please enter your name.')
      return
    }

    setSaving(true)
    setSaved(false)
    setError('')

    try {
      const profileRef = doc(db, 'profiles', user.uid)

      await setDoc(profileRef, {
        uid: user.uid,
        name: name.trim(),
        bio: bio.trim(),
        teach: teach.trim(),
        learn: learn.trim(),
        level,
        updatedAt: serverTimestamp()
      }, { merge: true })

      setSaved(true)
    } catch (err) {
      console.error('Profile saving error:', err)
      setError(`${err.message} (${err.code || 'unknown error'})`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="profile-page">

      <header className="profile-heading">
        <div className="profile-heading-content">
          <span className="eyebrow">YOUR PERSONAL SPACE</span>
          <h1>Build your <span>profile.</span></h1>
          <p>
            Your skills. Your experience. Your next opportunity.
          </p>
        </div>

        <div className="profile-heading-icon">👤</div>
      </header>

      {!user && !loading ? (
        <div className="profile-empty">
          <div className="profile-empty-icon">🔐</div>
          <h2>Login to continue</h2>
          <p>Your profile will be saved to your SkillSwap account.</p>
          <a href="#auth">Go to Login →</a>
        </div>
      ) : loading ? (
        <div className="profile-empty">
          <div className="profile-empty-icon">⏳</div>
          <h2>Loading your profile...</h2>
          <p>Getting your SkillSwap information ready.</p>
        </div>
      ) : (

        <div className="profile-layout">

          <section className="profile-progress">

            <div className="progress-top">
              <div>
                <span className="eyebrow">PROFILE STRENGTH</span>
                <h2>Your profile completion</h2>
                <p>Complete these steps to build a stronger profile.</p>
              </div>

              <div className="progress-number">
                {progress}<small>%</small>
              </div>
            </div>

            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label="Profile completion"
            >
              <div
                className="progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="progress-footer">
              <span>{completedCount} of 5 steps completed</span>
              <span>{progress === 100 ? 'Completed!' : 'Keep going!'}</span>
            </div>

            <div className="progress-checklist">
              {checklist.map((item, index) => (
                <div className="checklist-item" key={index}>
                  <span className={item.completed ? 'check done' : 'check'}>
                    {item.completed ? '✓' : '○'}
                  </span>

                  <span className={item.completed ? 'completed-text' : ''}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            {progress === 100 && (
              <div className="profile-complete-badge">
                🏆 Profile completed! You're ready to connect.
              </div>
            )}

          </section>

          <form className="profile-form" onSubmit={saveProfile}>

            <div className="form-heading">
              <span className="eyebrow">PROFILE SETTINGS</span>
              <h2>Personal information</h2>
              <p>Tell the community a little about yourself.</p>
            </div>

            <section className="profile-section">
              <div className="section-heading">
                <span>01</span>
                <h3>Basic information</h3>
              </div>

              <label htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                value={name}
                onChange={handleChange(setName)}
                placeholder="Enter your full name"
                required
              />

              <label htmlFor="profile-bio">About yourself</label>
              <textarea
                id="profile-bio"
                value={bio}
                onChange={handleChange(setBio)}
                placeholder="Tell people about your interests and experience..."
              />

              <label htmlFor="profile-level">Experience level</label>
              <select
                id="profile-level"
                value={level}
                onChange={handleChange(setLevel)}
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
                <option>Expert</option>
              </select>
            </section>

            <section className="profile-section">
              <div className="section-heading">
                <span>02</span>
                <h3>Skills I can teach</h3>
              </div>

              <p className="hint">
                Share the skills you can help others learn.
              </p>

              <input
                value={teach}
                onChange={handleChange(setTeach)}
                placeholder="HTML, CSS, JavaScript"
              />

              <div className="skill-tags">
                {teachSkills.map((skill, i) => (
                  <span key={i}>{skill}</span>
                ))}
              </div>
            </section>

            <section className="profile-section">
              <div className="section-heading">
                <span>03</span>
                <h3>Skills I want to learn</h3>
              </div>

              <p className="hint">
                What would you like to learn from other members?
              </p>

              <input
                value={learn}
                onChange={handleChange(setLearn)}
                placeholder="React, Python, UI/UX"
              />

              <div className="skill-tags learning">
                {learnSkills.map((skill, i) => (
                  <span key={i}>{skill}</span>
                ))}
              </div>
            </section>

            {error && (
              <p className="auth-error">{error}</p>
            )}

            <button
              className="save-profile"
              type="submit"
              disabled={saving}
            >
              {saving ? 'Saving your profile...' : 'Save my profile →'}
            </button>

            {saved && (
              <p className="saved-message">
                ✓ Your profile has been saved successfully!
              </p>
            )}

          </form>

          <aside className="profile-preview">

            <div className="preview-top">
              <span className="eyebrow">LIVE PREVIEW</span>
              <span className="preview-live">
                <i /> LIVE
              </span>
            </div>

            <div className="preview-avatar">
              {name.trim() ? name.trim().charAt(0).toUpperCase() : '👤'}
            </div>

            <h2>{name || 'Your Name'}</h2>

            <span className="level-badge">{level}</span>

            <p className="preview-bio">
              {bio || 'Your introduction will appear here.'}
            </p>

            <div className="preview-divider" />

            <h3>What I can teach</h3>

            <div className="skill-tags">
              {teachSkills.length ? (
                teachSkills.map((skill, i) => (
                  <span key={i}>{skill}</span>
                ))
              ) : (
                <small>No teaching skills added yet.</small>
              )}
            </div>

            <h3>What I want to learn</h3>

            <div className="skill-tags learning">
              {learnSkills.length ? (
                learnSkills.map((skill, i) => (
                  <span key={i}>{skill}</span>
                ))
              ) : (
                <small>No learning skills added yet.</small>
              )}
            </div>

            <div className="preview-footer">
              <span>POWERED BY</span>
              <strong>SkillSwap.</strong>
            </div>

          </aside>

        </div>
      )}

    </main>
  )
}

export default Profile
