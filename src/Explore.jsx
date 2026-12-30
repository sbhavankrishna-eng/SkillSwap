
import { useState, useEffect } from 'react'
import { auth, db } from './firebase'
import { onAuthStateChanged } from 'firebase/auth'

import {
  collection,
  getDocs,
  doc,
  getDoc,
  addDoc,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore'

import { calculateMatch } from './matching'
import './Explore.css'

const categories = [
  'All',
  'HTML',
  'CSS',
  'JavaScript',
  'Python',
  'React',
  'Figma'
]

const splitSkills = (value) =>
  String(value || '')
    .split(',')
    .map(skill => skill.trim())
    .filter(Boolean)

function Explore() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')

  const [members, setMembers] = useState([])
  const [currentUser, setCurrentUser] = useState({})
  const [user, setUser] = useState(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sendingId, setSendingId] = useState(null)

  // Load profiles
  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(auth, async (currentUserAuth) => {
      if (!active) return

      setUser(currentUserAuth)
      setLoading(true)
      setError('')

      if (!currentUserAuth) {
        setMembers([])
        setCurrentUser({})
        setLoading(false)
        return
      }

      try {
        const myProfileRef = doc(
          db,
          'profiles',
          currentUserAuth.uid
        )

        const myProfileSnap = await getDoc(myProfileRef)

        if (!active) return

        const myData = myProfileSnap.exists()
          ? myProfileSnap.data()
          : {
              name: currentUserAuth.displayName || '',
              teach: '',
              learn: ''
            }

        setCurrentUser(myData)

        const profilesSnapshot = await getDocs(
          collection(db, 'profiles')
        )

        if (!active) return

        const profileList = profilesSnapshot.docs
          .filter(profileDoc => profileDoc.id !== currentUserAuth.uid)
          .map(profileDoc => ({
            id: profileDoc.id,
            ...profileDoc.data(),
            avatar: '👤'
          }))

        setMembers(profileList)

      } catch (err) {
        console.error('Explore loading error:', err)

        if (active) {
          setError(`${err.message} (${err.code || 'unknown error'})`)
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

  // Calculate matches
  const matchedMembers = members
    .map(person => ({
      ...person,
      match: calculateMatch(person, currentUser)
    }))
    .sort((a, b) => b.match.score - a.match.score)

  // Search and filters
  const filteredMembers = matchedMembers.filter(person => {
    const searchText = search.toLowerCase()

    const matchesSearch =
      (person.name || '').toLowerCase().includes(searchText) ||
      (person.teach || '').toLowerCase().includes(searchText) ||
      (person.learn || '').toLowerCase().includes(searchText)

    const matchesCategory =
      category === 'All' ||
      (person.teach || '').toLowerCase().includes(category.toLowerCase()) ||
      (person.learn || '').toLowerCase().includes(category.toLowerCase())

    return matchesSearch && matchesCategory
  })

  // Send learning request
  const sendRequest = async (person, mode) => {
    if (!user) {
      alert('Please log in to send a request.')
      return
    }

    if (sendingId) return

    const requestedSkills = person.match.matches.length > 0
      ? person.match.matches
      : splitSkills(person.teach)

    const offeredSkills = person.match.reverseMatches

    const requestedSkill = requestedSkills.join(', ')
    const offeredSkill = offeredSkills.join(', ')

    if (!requestedSkill) {
      alert('This member has not added any teaching skills yet.')
      return
    }

    if (mode === 'Mutual Exchange' && !offeredSkill) {
      alert('There is no matching skill you can offer this member. Try Request Teaching instead.')
      return
    }

    try {
      setSendingId(person.id)

      const existingQuery = query(
        collection(db, 'requests'),
        where('fromUid', '==', user.uid),
        where('toUid', '==', person.id)
      )

      const existingSnapshot = await getDocs(existingQuery)

      if (!existingSnapshot.empty) {
        alert(`You have already sent a request to ${person.name}.`)
        return
      }

      await addDoc(collection(db, 'requests'), {
        fromUid: user.uid,
        toUid: person.id,

        fromName:
          currentUser.name ||
          user.displayName ||
          user.email ||
          'SkillSwap Member',

        toName: person.name || 'SkillSwap Member',

        mode,

        requestedSkill,

        offeredSkill: mode === 'Mutual Exchange'
          ? offeredSkill
          : '',

        skill: requestedSkill,

        status: 'Pending',
        createdAt: serverTimestamp()
      })

      alert(
        mode === 'Mutual Exchange'
          ? `Mutual exchange request sent to ${person.name}!`
          : `Teaching request sent to ${person.name}!`
      )

    } catch (err) {
      console.error('Request sending error:', err)
      alert(`Could not send request: ${err.message}`)
    } finally {
      setSendingId(null)
    }
  }

  return (
    <section className="explore-page" id="explore">

      <div className="explore-heading">
        <span className="explore-eyebrow">
          THE SKILLSWAP COMMUNITY
        </span>

        <h1>
          Find your next <span>skill partner.</span>
        </h1>

        <p>
          Connect with learners, exchange knowledge and grow together.
        </p>
      </div>

      {/* SEARCH */}

      <div className="explore-toolbar">
        <div className="explore-search">
          <span>⌕</span>

          <input
            type="text"
            placeholder="Search by name or skill..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          {search && (
            <button
              className="clear-search"
              onClick={() => setSearch('')}
              type="button"
            >
              ×
            </button>
          )}
        </div>

        <div className="category-filters">
          {categories.map(item => (
            <button
              key={item}
              className={category === item ? 'active' : ''}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* RESULTS */}

      <div className="explore-results-heading">
        <div>
          <h2>Discover people</h2>
          <p>Members ranked by skill compatibility.</p>
        </div>

        {!loading && !error && user && (
          <span className="member-count">
            {filteredMembers.length} Members
          </span>
        )}
      </div>

      {!user && !loading && (
        <div className="explore-message">
          <span>🔐</span>
          <h3>Login required</h3>
          <p>Please log in to discover SkillSwap members.</p>
          <a href="#auth">Go to Login →</a>
        </div>
      )}

      {loading && (
        <div className="explore-message">
          <span>⏳</span>
          <h3>Finding your skill partners...</h3>
          <p>Loading community profiles.</p>
        </div>
      )}

      {error && (
        <div className="explore-message error-message">
          <span>⚠️</span>
          <h3>Something went wrong</h3>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && user && (
        <div className="members-grid">

          {filteredMembers.map(person => {
            const teachingSkills = splitSkills(person.teach)
            const learningSkills = splitSkills(person.learn)

            return (
              <article className="member-card" key={person.id}>

                <div className="member-card-top">
                  <div className="member-avatar">
                    {person.avatar}
                  </div>

                  <span className="member-level">
                    {person.level || 'Beginner'}
                  </span>
                </div>

                <h3>{person.name || 'SkillSwap Member'}</h3>

                <p className="member-description">
                  {person.bio || 'Ready to learn, teach and exchange skills.'}
                </p>

                {/* MATCH SCORE */}

                <div className="match-box">
                  <div className="match-info">
                    <span>Skill compatibility</span>
                    <strong>{person.match.score}%</strong>
                  </div>

                  <div className="match-progress">
                    <div
                      className="match-progress-fill"
                      style={{
                        width: `${person.match.score}%`
                      }}
                    />
                  </div>
                </div>

                {/* TEACHING SKILLS */}

                <div className="member-skills">
                  <h4>
                    <span>↗</span> Can teach
                  </h4>

                  <div className="skill-tags">
                    {teachingSkills.length > 0 ? (
                      teachingSkills.map((skill, index) => (
                        <span key={index}>{skill}</span>
                      ))
                    ) : (
                      <small>Not specified</small>
                    )}
                  </div>
                </div>

                {/* LEARNING SKILLS */}

                <div className="member-skills">
                  <h4>
                    <span>✦</span> Wants to learn
                  </h4>

                  <div className="skill-tags learning-tags">
                    {learningSkills.length > 0 ? (
                      learningSkills.map((skill, index) => (
                        <span key={index}>{skill}</span>
                      ))
                    ) : (
                      <small>Not specified</small>
                    )}
                  </div>
                </div>

                {/* MATCH DETAILS */}

                <div className="match-details">
                  <h4>Why this match?</h4>

                  {person.match.matches.length > 0 && (
                    <p>
                      <strong>They can teach you:</strong>{' '}
                      {person.match.matches.join(', ')}
                    </p>
                  )}

                  {person.match.reverseMatches.length > 0 && (
                    <p>
                      <strong>You can teach them:</strong>{' '}
                      {person.match.reverseMatches.join(', ')}
                    </p>
                  )}

                  {person.match.matches.length === 0 &&
                    person.match.reverseMatches.length === 0 && (
                      <p>
                        Explore their skills and discover learning opportunities.
                      </p>
                    )}
                </div>

                {/* LEARNING MODE BUTTONS */}

                <div className="learning-options">
                  <h4>Choose your learning mode</h4>

                  <button
                    className="view-profile"
                    onClick={() => sendRequest(person, 'Mutual Exchange')}
                    disabled={
                      sendingId !== null ||
                      person.match.reverseMatches.length === 0 ||
                      teachingSkills.length === 0
                    }
                  >
                    {sendingId === person.id
                      ? 'Sending request...'
                      : '↔ Mutual Skill Exchange'}
                  </button>

                  <button
                    className="view-profile teaching-request"
                    onClick={() => sendRequest(person, 'One-way Teaching')}
                    disabled={
                      sendingId !== null ||
                      teachingSkills.length === 0
                    }
                  >
                    {sendingId === person.id
                      ? 'Sending request...'
                      : '🎓 Request Teaching'}
                  </button>

                </div>

              </article>
            )
          })}

        </div>
      )}

      {!loading && !error && user && filteredMembers.length === 0 && (
        <div className="explore-message">
          <span>🔎</span>
          <h3>No members found</h3>
          <p>Try another search or select a different skill category.</p>

          <button
            className="reset-filters"
            onClick={() => {
              setSearch('')
              setCategory('All')
            }}
          >
            Clear filters
          </button>
        </div>
      )}

    </section>
  )
}

export default Explore
