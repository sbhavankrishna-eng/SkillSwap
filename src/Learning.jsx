
import { useState, useEffect } from 'react'

import { auth, db } from './firebase'
import { onAuthStateChanged } from 'firebase/auth'

import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp,
  runTransaction,
  getDoc,
  addDoc
} from 'firebase/firestore'

import './Learning.css'

function Learning() {
  const [connections, setConnections] = useState([])
  const [currentUser, setCurrentUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [goalInputs, setGoalInputs] = useState({})
  const [sessionInputs, setSessionInputs] = useState({})
  const [targetInputs, setTargetInputs] = useState({})

  const [savingId, setSavingId] = useState(null)
  const [sessionSavingId, setSessionSavingId] = useState(null)
  const [targetSavingId, setTargetSavingId] = useState(null)
  const [lessonSavingId, setLessonSavingId] = useState(null)

  const [lessonHistory, setLessonHistory] = useState({})

  // AUTHENTICATION AND CONNECTIONS
  useEffect(() => {
    let unsubscribeSent
    let unsubscribeReceived

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user)

      if (!user) {
        setConnections([])
        setLoading(false)
        return
      }

      const sentQuery = query(
        collection(db, 'requests'),
        where('fromUid', '==', user.uid),
        where('status', '==', 'Accepted')
      )

      const receivedQuery = query(
        collection(db, 'requests'),
        where('toUid', '==', user.uid),
        where('status', '==', 'Accepted')
      )

      const updateConnections = () => {
        if (unsubscribeSent) unsubscribeSent()
        if (unsubscribeReceived) unsubscribeReceived()
      }

      let sentConnections = []
      let receivedConnections = []

      const mergeConnections = () => {
        const allConnections = [
          ...sentConnections,
          ...receivedConnections
        ]

        const uniqueConnections = Array.from(
          new Map(allConnections.map(item => [item.id, item])).values()
        )

        setConnections(uniqueConnections)
        setLoading(false)
      }

      unsubscribeSent = onSnapshot(
        sentQuery,
        (snapshot) => {
          sentConnections = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
          }))
          mergeConnections()
        },
        (err) => {
          console.error(err)
          setError('Could not load your learning connections.')
          setLoading(false)
        }
      )

      unsubscribeReceived = onSnapshot(
        receivedQuery,
        (snapshot) => {
          receivedConnections = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
          }))
          mergeConnections()
        },
        (err) => {
          console.error(err)
          setError('Could not load your learning connections.')
          setLoading(false)
        }
      )
    })

    return () => {
      unsubscribeAuth()
      if (unsubscribeSent) unsubscribeSent()
      if (unsubscribeReceived) unsubscribeReceived()
    }
  }, [])

  // REAL-TIME LESSON HISTORY
  useEffect(() => {
    if (!connections.length) {
      setLessonHistory({})
      return
    }

    const unsubscribers = connections.map(connection => {
      const lessonsRef = collection(
        db,
        'requests',
        connection.id,
        'lessons'
      )

      return onSnapshot(
        lessonsRef,
        (snapshot) => {
          const lessons = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
          }))

          lessons.sort((a, b) => a.lessonNumber - b.lessonNumber)

          setLessonHistory(previous => ({
            ...previous,
            [connection.id]: lessons
          }))
        },
        (err) => {
          console.error(err)
          setError('Could not load lesson history.')
        }
      )
    })

    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe())
    }
  }, [connections])

  // SAVE LEARNING GOAL
  const saveGoal = async (connection) => {
    if (!currentUser) return

    setSavingId(connection.id)
    setError('')

    try {
      await updateDoc(doc(db, 'requests', connection.id), {
        learningGoal: goalInputs[connection.id] ?? connection.learningGoal ?? '',
        goalUpdatedAt: serverTimestamp(),
        goalUpdatedBy: currentUser.uid
      })
    } catch (err) {
      console.error(err)
      setError('Could not save your learning goal.')
    } finally {
      setSavingId(null)
    }
  }

  // SCHEDULE SESSION
  const saveSession = async (connection) => {
    if (!currentUser) return

    const session = sessionInputs[connection.id] || {}

    if (!session.date || !session.time) {
      setError('Please select a session date and time.')
      return
    }

    if (session.date < new Date().toLocaleDateString('en-CA')) {
      setError('Please select a future date.')
      return
    }

    if ((session.note || '').length > 300) {
      setError('Session note must be under 300 characters.')
      return
    }

    setSessionSavingId(connection.id)
    setError('')

    try {
      await updateDoc(doc(db, 'requests', connection.id), {
        sessionDate: session.date,
        sessionTime: session.time,
        sessionNote: session.note || '',
        sessionStatus: 'Pending',
        sessionProposedBy: currentUser.uid,
        scheduleUpdatedAt: serverTimestamp(),
        scheduleUpdatedBy: currentUser.uid
      })
    } catch (err) {
      console.error(err)
      setError('Could not schedule the session.')
    } finally {
      setSessionSavingId(null)
    }
  }

  // ACCEPT OR DECLINE SESSION
  const respondToSession = async (connection, status) => {
    if (!currentUser) return

    if (connection.sessionProposedBy === currentUser.uid) {
      setError('You cannot respond to your own session proposal.')
      return
    }

    try {
      setError('')

      await updateDoc(doc(db, 'requests', connection.id), {
        sessionStatus: status,
        sessionRespondedBy: currentUser.uid,
        sessionRespondedAt: serverTimestamp()
      })
    } catch (err) {
      console.error(err)
      setError('Could not update the session response.')
    }
  }

  // SET LESSON TARGET
  const saveLessonTarget = async (connection) => {
    if (!currentUser) return

    const target = Number(targetInputs[connection.id])

    if (!Number.isInteger(target) || target < 1 || target > 1000) {
      setError('Please enter a lesson target between 1 and 1000.')
      return
    }

    const completed = connection.lessonsCompleted || 0

    if (target < completed) {
      setError(`Your target cannot be below ${completed} completed lessons.`)
      return
    }

    setTargetSavingId(connection.id)
    setError('')

    try {
      await updateDoc(doc(db, 'requests', connection.id), {
        lessonTarget: target,
        lessonTargetUpdatedAt: serverTimestamp(),
        lessonTargetUpdatedBy: currentUser.uid
      })
    } catch (err) {
      console.error(err)
      setError('Could not update the lesson target.')
    } finally {
      setTargetSavingId(null)
    }
  }

  // COMPLETE LESSON AND SAVE HISTORY ATOMICALLY
  const completeLesson = async (connection) => {
    if (!currentUser || lessonSavingId === connection.id) return

    setLessonSavingId(connection.id)
    setError('')

    try {
      const connectionRef = doc(db, 'requests', connection.id)

      const newLessonRef = doc(
        collection(db, 'requests', connection.id, 'lessons')
      )

      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(connectionRef)

        if (!snapshot.exists()) {
          throw new Error('Connection not found.')
        }

        const data = snapshot.data()
        const target = data.lessonTarget || 0
        const completed = data.lessonsCompleted || 0

        if (!target) {
          throw new Error('Please set your lesson target first.')
        }

        if (completed >= target) {
          throw new Error('All planned lessons are completed!')
        }

        const nextLessonNumber = completed + 1

        transaction.update(connectionRef, {
          lessonsCompleted: nextLessonNumber,
          lessonCompletedAt: serverTimestamp(),
          lessonCompletedBy: currentUser.uid
        })

        transaction.set(newLessonRef, {
          lessonNumber: nextLessonNumber,
          completedBy: currentUser.uid,
          completedAt: serverTimestamp()
        })
      })
    } catch (err) {
      console.error(err)
      setError(err.message || 'Could not update lesson progress.')
    } finally {
      setLessonSavingId(null)
    }
  }

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Date unavailable'

    const date = timestamp.toDate
      ? timestamp.toDate()
      : new Date(timestamp)

    return date.toLocaleString()
  }

  if (loading) {
    return (
      <section className="learning-page" id="learning">
        <h2>Loading your Learning Workspace...</h2>
      </section>
    )
  }

  return (
    <section className="learning-page" id="learning">

      <div className="learning-heading">
        <h1>Learning Workspace</h1>
        <p>Plan sessions, track progress and learn together.</p>
      </div>

      {error && (
        <div className="learning-error">
          {error}
        </div>
      )}

      {!currentUser && (
        <p>Please log in to access your Learning Workspace.</p>
      )}

      {currentUser && connections.length === 0 && (
        <div className="learning-empty">
          <h3>No accepted connections yet</h3>
          <p>Accept a connection request to start learning together.</p>
        </div>
      )}

      <div className="learning-connections">

        {connections.map(connection => {
          const isSender = connection.fromUid === currentUser?.uid

          const partnerName = isSender
            ? connection.toName
            : connection.fromName

          const isOneWay = connection.mode === 'One-way Teaching'

          const completed = connection.lessonsCompleted || 0
          const target = connection.lessonTarget || 0

          const progress = target
            ? Math.min(100, Math.round((completed / target) * 100))
            : 0

          const history = lessonHistory[connection.id] || []

          return (
            <div className="learning-card" key={connection.id}>

              <div className="learning-card-heading">
                <div>
                  <h2>{partnerName || 'Learning Partner'}</h2>
                  <span className="connection-mode">
                    {connection.mode || 'Mutual Skill Exchange'}
                  </span>
                </div>
              </div>

              {/* LEARNING DETAILS */}
              <div className="learning-details">
                <p>
                  <strong>Learning mode:</strong>{' '}
                  {isOneWay ? 'One-way Teaching' : 'Mutual Skill Exchange'}
                </p>

                <p>
                  <strong>Requested skill:</strong>{' '}
                  {connection.requestedSkill || connection.skill || 'Not specified'}
                </p>

                {!isOneWay && (
                  <p>
                    <strong>Offered skill:</strong>{' '}
                    {connection.offeredSkill || 'Not specified'}
                  </p>
                )}
              </div>

              {/* LEARNING GOAL */}
              <div className="learning-goal">
                <h3>Learning Goal</h3>

                <textarea
                  maxLength={300}
                  placeholder="What do you want to achieve together?"
                  value={
                    goalInputs[connection.id] ??
                    connection.learningGoal ??
                    ''
                  }
                  onChange={(e) =>
                    setGoalInputs(previous => ({
                      ...previous,
                      [connection.id]: e.target.value
                    }))
                  }
                />

                <div className="goal-footer">
                  <span>
                    {(goalInputs[connection.id] ??
                      connection.learningGoal ??
                      '').length}/300
                  </span>

                  <button
                    onClick={() => saveGoal(connection)}
                    disabled={savingId === connection.id}
                  >
                    {savingId === connection.id ? 'Saving...' : 'Save Goal'}
                  </button>
                </div>
              </div>

              {/* SESSION SCHEDULING */}
              <div className="learning-session">
                <h3>Schedule a Learning Session</h3>

                <label>Date</label>
                <input
                  type="date"
                  value={
                    sessionInputs[connection.id]?.date ??
                    connection.sessionDate ??
                    ''
                  }
                  onChange={(e) =>
                    setSessionInputs(previous => ({
                      ...previous,
                      [connection.id]: {
                        ...previous[connection.id],
                        date: e.target.value
                      }
                    }))
                  }
                />

                <label>Time</label>
                <input
                  type="time"
                  value={
                    sessionInputs[connection.id]?.time ??
                    connection.sessionTime ??
                    ''
                  }
                  onChange={(e) =>
                    setSessionInputs(previous => ({
                      ...previous,
                      [connection.id]: {
                        ...previous[connection.id],
                        time: e.target.value
                      }
                    }))
                  }
                />

                <label>Session Note</label>
                <textarea
                  maxLength={300}
                  placeholder="What will you cover in this session?"
                  value={
                    sessionInputs[connection.id]?.note ??
                    connection.sessionNote ??
                    ''
                  }
                  onChange={(e) =>
                    setSessionInputs(previous => ({
                      ...previous,
                      [connection.id]: {
                        ...previous[connection.id],
                        note: e.target.value
                      }
                    }))
                  }
                />

                <button
                  className="session-save-btn"
                  onClick={() => saveSession(connection)}
                  disabled={sessionSavingId === connection.id}
                >
                  {sessionSavingId === connection.id
                    ? 'Saving...'
                    : 'Schedule / Update Session'}
                </button>

                {connection.sessionDate && (
                  <div className="session-saved">
                    <p>
                      <strong>Scheduled:</strong>{' '}
                      {connection.sessionDate} at {connection.sessionTime}
                    </p>

                    {connection.sessionNote && (
                      <p>{connection.sessionNote}</p>
                    )}

                    <strong className={`session-status-${(
                      connection.sessionStatus || 'pending'
                    ).toLowerCase()}`}>
                      Status: {connection.sessionStatus || 'Pending'}
                    </strong>

                    {connection.sessionStatus === 'Pending' && (
                      connection.sessionProposedBy === currentUser.uid ? (
                        <p>Waiting for your partner's response.</p>
                      ) : (
                        <div className="session-response-buttons">
                          <button
                            onClick={() =>
                              respondToSession(connection, 'Confirmed')
                            }
                          >
                            Accept
                          </button>

                          <button
                            onClick={() =>
                              respondToSession(connection, 'Declined')
                            }
                          >
                            Decline
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* LESSON PROGRESS */}
              <div className="lesson-progress">
                <div className="lesson-progress-heading">
                  <h3>Lesson Progress</h3>
                </div>

                <label>Set your shared lesson target</label>

                <div className="lesson-target-controls">
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    placeholder="Number of lessons"
                    value={
                      targetInputs[connection.id] ??
                      (connection.lessonTarget || '')
                    }
                    onChange={(e) =>
                      setTargetInputs(previous => ({
                        ...previous,
                        [connection.id]: e.target.value
                      }))
                    }
                  />

                  <button
                    onClick={() => saveLessonTarget(connection)}
                    disabled={targetSavingId === connection.id}
                  >
                    {targetSavingId === connection.id
                      ? 'Saving...'
                      : 'Save Target'}
                  </button>
                </div>

                <div className="lesson-progress-count">
                  <strong>{completed} / {target || 0}</strong>
                  <span>{progress}% completed</span>
                </div>

                <div className="lesson-progress-track">
                  <div
                    className="lesson-progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <button
                  className="lesson-complete-btn"
                  onClick={() => completeLesson(connection)}
                  disabled={
                    !target ||
                    completed >= target ||
                    lessonSavingId === connection.id
                  }
                >
                  {lessonSavingId === connection.id
                    ? 'Updating...'
                    : completed >= target && target
                      ? 'All Lessons Completed'
                      : 'Mark One Lesson Complete'}
                </button>

                {!target && (
                  <p className="lesson-progress-empty">
                    Set a lesson target to start tracking your progress.
                  </p>
                )}
              </div>

              {/* NEW: LESSON HISTORY */}
              <div className="lesson-history">
                <div className="lesson-history-heading">
                  <h3>Lesson History</h3>
                  <span>{history.length} lessons recorded</span>
                </div>

                {history.length === 0 ? (
                  <p className="lesson-history-empty">
                    No lessons completed yet. Your completed lessons will
                    appear here.
                  </p>
                ) : (
                  <div className="lesson-history-list">
                    {history.map(lesson => (
                      <div
                        className="lesson-history-item"
                        key={lesson.id}
                      >
                        <div className="lesson-history-number">
                          {lesson.lessonNumber}
                        </div>

                        <div className="lesson-history-info">
                          <strong>
                            Lesson {lesson.lessonNumber} completed
                          </strong>

                          <span>
                            Completed by:{' '}
                            {lesson.completedBy === currentUser.uid
                              ? 'You'
                              : partnerName}
                          </span>

                          <span>
                            {formatDate(lesson.completedAt)}
                          </span>
                        </div>

                        <span className="lesson-history-check">
                          Completed
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )
        })}

      </div>
    </section>
  )
}

export default Learning
