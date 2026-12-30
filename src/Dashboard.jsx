
import { useState, useEffect, useMemo } from 'react'
import { auth, db } from './firebase'
import { onAuthStateChanged } from 'firebase/auth'

import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc
} from 'firebase/firestore'

import './Dashboard.css'

function Dashboard() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [sent, setSent] = useState([])
  const [received, setReceived] = useState([])
  const [lessonActivities, setLessonActivities] = useState([])
  const [loading, setLoading] = useState(true)

  // AUTHENTICATION AND FIRESTORE DATA
  useEffect(() => {
    let unsubscribeSent = null
    let unsubscribeReceived = null
    let active = true

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (unsubscribeSent) unsubscribeSent()
      if (unsubscribeReceived) unsubscribeReceived()

      setUser(currentUser)
      setSent([])
      setReceived([])
      setLessonActivities([])
      setProfile(null)

      if (!currentUser) {
        setLoading(false)
        return
      }

      setLoading(true)

      try {
        const profileSnap = await getDoc(
          doc(db, 'profiles', currentUser.uid)
        )

        if (!active) return

        if (profileSnap.exists()) {
          setProfile(profileSnap.data())
        }

        const sentQuery = query(
          collection(db, 'requests'),
          where('fromUid', '==', currentUser.uid)
        )

        const receivedQuery = query(
          collection(db, 'requests'),
          where('toUid', '==', currentUser.uid)
        )

        unsubscribeSent = onSnapshot(
          sentQuery,
          snapshot => {
            if (!active) return

            setSent(
              snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
              }))
            )

            setLoading(false)
          },
          error => {
            console.error('Sent requests error:', error)
            setLoading(false)
          }
        )

        unsubscribeReceived = onSnapshot(
          receivedQuery,
          snapshot => {
            if (!active) return

            setReceived(
              snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
              }))
            )

            setLoading(false)
          },
          error => {
            console.error('Received requests error:', error)
            setLoading(false)
          }
        )
      } catch (error) {
        console.error('Dashboard error:', error)
        setLoading(false)
      }
    })

    return () => {
      active = false
      unsubscribeAuth()

      if (unsubscribeSent) unsubscribeSent()
      if (unsubscribeReceived) unsubscribeReceived()
    }
  }, [])

  // REMOVE DUPLICATE REQUESTS
  const allRequests = useMemo(() => {
    return Array.from(
      new Map(
        [...sent, ...received].map(item => [item.id, item])
      ).values()
    )
  }, [sent, received])

  // ACCEPTED CONNECTIONS
  const acceptedConnections = useMemo(() => {
    return allRequests.filter(
      request => request.status === 'Accepted'
    )
  }, [allRequests])

  // REAL-TIME LESSON HISTORY
  useEffect(() => {
    if (!user || acceptedConnections.length === 0) {
      setLessonActivities([])
      return
    }

    const activitiesByConnection = {}

    const unsubscribers = acceptedConnections.map(connection => {
      const lessonsRef = collection(
        db,
        'requests',
        connection.id,
        'lessons'
      )

      return onSnapshot(
        lessonsRef,
        snapshot => {
          const isSender = connection.fromUid === user.uid

          const partnerName = isSender
            ? connection.toName
            : connection.fromName

          activitiesByConnection[connection.id] = snapshot.docs.map(item => ({
            id: item.id,
            connectionId: connection.id,
            partnerName: partnerName || 'Learning Partner',
            ...item.data()
          }))

          const allLessons = Object.values(
            activitiesByConnection
          ).flat()

          setLessonActivities(allLessons)
        },
        error => {
          console.error('Lesson history error:', error)
        }
      )
    })

    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe())
    }
  }, [user, acceptedConnections])

  // SKILL STATISTICS
  const skillCount = [
    ...(profile?.teach || '').split(','),
    ...(profile?.learn || '').split(',')
  ].filter(skill => skill.trim()).length

  const pendingIncoming = received.filter(
    request => request.status === 'Pending'
  ).length

  const pendingOutgoing = sent.filter(
    request => request.status === 'Pending'
  ).length

  const accepted = acceptedConnections.length

  // LEARNING STATISTICS
  const totalLessonsCompleted = acceptedConnections.reduce(
    (total, connection) => total + (connection.lessonsCompleted || 0),
    0
  )

  const connectionsWithTargets = acceptedConnections.filter(
    connection => Number(connection.lessonTarget) > 0
  )

  const totalLessonTargets = connectionsWithTargets.reduce(
    (total, connection) => total + connection.lessonTarget,
    0
  )

  const overallProgress = totalLessonTargets
    ? Math.min(
        100,
        Math.round(
          (connectionsWithTargets.reduce(
            (total, connection) =>
              total + (connection.lessonsCompleted || 0),
            0
          ) / totalLessonTargets) * 100
        )
      )
    : 0

  // UPCOMING CONFIRMED SESSIONS
  const today = new Date().toLocaleDateString('en-CA')

  const upcomingSessions = acceptedConnections
    .filter(connection =>
      connection.sessionStatus === 'Confirmed' &&
      connection.sessionDate &&
      connection.sessionDate >= today
    )
    .sort((a, b) => {
      const dateA = `${a.sessionDate} ${a.sessionTime || ''}`
      const dateB = `${b.sessionDate} ${b.sessionTime || ''}`

      return dateA.localeCompare(dateB)
    })

  // RECENT REQUEST ACTIVITY
  const recentRequestActivity = allRequests.map(request => {
    const isSent = request.fromUid === user?.uid

    return {
      id: `request-${request.id}`,
      type: 'request',
      status: request.status || 'Pending',
      title: isSent
        ? `You sent a request to ${request.toName || 'a member'}`
        : `${request.fromName || 'A member'} sent you a request`,
      description: `Skill: ${
        request.requestedSkill || request.skill || 'Skill exchange'
      }`,
      timestamp: request.createdAt
    }
  })

  // COMBINE RECENT REQUESTS AND LESSONS
  const recentActivity = [
    ...recentRequestActivity,
    ...lessonActivities.map(lesson => ({
      id: `lesson-${lesson.connectionId}-${lesson.id}`,
      type: 'lesson',
      title: `Lesson ${lesson.lessonNumber} completed`,
      description: `Learning with ${lesson.partnerName}`,
      timestamp: lesson.completedAt
    }))
  ]
    .sort((a, b) => {
      const timeA = a.timestamp?.seconds || 0
      const timeB = b.timestamp?.seconds || 0

      return timeB - timeA
    })
    .slice(0, 6)

  const formatDate = (dateValue) => {
    if (!dateValue) return 'Date unavailable'

    const date = dateValue.toDate
      ? dateValue.toDate()
      : new Date(dateValue)

    return date.toLocaleString()
  }

  if (loading) {
    return (
      <div className="dashboard-page dashboard-loading">
        Loading your dashboard...
      </div>
    )
  }

  if (!user) {
    return (
      <div className="dashboard-page dashboard-loading">
        Please login to view your dashboard.
      </div>
    )
  }

  return (
    <section className="dashboard-page">

      {/* HEADER */}
      <div className="dashboard-heading">
        <span className="dashboard-tag">YOUR WORKSPACE</span>

        <h1>
          Welcome back, {profile?.name || user.displayName || 'Learner'} 👋
        </h1>

        <p>
          Track your learning journey and manage your skill exchanges.
        </p>
      </div>

      {/* MAIN STATISTICS */}
      <div className="dashboard-stats">

        <div className="dashboard-card">
          <span>🎯</span>
          <h3>{skillCount}</h3>
          <p>Skills Added</p>
        </div>

        <div className="dashboard-card">
          <span>📩</span>
          <h3>{pendingIncoming}</h3>
          <p>Incoming Requests</p>
        </div>

        <div className="dashboard-card">
          <span>🚀</span>
          <h3>{pendingOutgoing}</h3>
          <p>Sent Requests</p>
        </div>

        <div className="dashboard-card">
          <span>🤝</span>
          <h3>{accepted}</h3>
          <p>Learning Partners</p>
        </div>

      </div>

      {/* LEARNING STATISTICS */}
      <div className="dashboard-learning-section">

        <div className="dashboard-section-heading">
          <span className="dashboard-tag">YOUR PROGRESS</span>
          <h2>Learning Overview</h2>
          <p>See how far you've progressed with your learning partners.</p>
        </div>

        <div className="learning-overview-grid">

          <div className="learning-overview-card">
            <span className="overview-icon">📚</span>
            <div>
              <h3>{totalLessonsCompleted}</h3>
              <p>Lessons Completed</p>
            </div>
          </div>

          <div className="learning-overview-card">
            <span className="overview-icon">📅</span>
            <div>
              <h3>{upcomingSessions.length}</h3>
              <p>Upcoming Sessions</p>
            </div>
          </div>

        </div>

        <div className="overall-progress-card">
          <div className="overall-progress-heading">
            <div>
              <h3>Overall Learning Progress</h3>
              <p>
                {totalLessonTargets
                  ? `${totalLessonsCompleted} lessons completed out of ${totalLessonTargets} planned`
                  : 'Set lesson targets with your partners to track progress.'}
              </p>
            </div>

            <strong>{overallProgress}%</strong>
          </div>

          <div className="overall-progress-track">
            <div
              className="overall-progress-fill"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>

      </div>

      {/* UPCOMING SESSIONS */}
      <div className="dashboard-sessions">

        <div className="dashboard-section-heading">
          <span className="dashboard-tag">STAY ON TRACK</span>
          <h2>Upcoming Sessions</h2>
          <p>Your confirmed learning sessions.</p>
        </div>

        {upcomingSessions.length === 0 ? (
          <div className="dashboard-empty">
            No upcoming confirmed sessions. Schedule one in your Learning Workspace!
          </div>
        ) : (
          <div className="upcoming-session-list">
            {upcomingSessions.slice(0, 4).map(session => {
              const isSender = session.fromUid === user.uid

              const partnerName = isSender
                ? session.toName
                : session.fromName

              return (
                <div className="upcoming-session-item" key={session.id}>
                  <div className="session-date-icon">
                    <span>📅</span>
                  </div>

                  <div className="upcoming-session-info">
                    <strong>{partnerName || 'Learning Partner'}</strong>
                    <p>
                      {session.sessionDate} at {session.sessionTime}
                    </p>

                    {session.sessionNote && (
                      <span>{session.sessionNote}</span>
                    )}
                  </div>

                  <span className="confirmed-label">Confirmed</span>
                </div>
              )
            })}
          </div>
        )}

      </div>

      {/* QUICK ACTIONS */}
      <div className="dashboard-bottom">

        <div className="dashboard-welcome">
          <span className="dashboard-tag">KEEP GROWING</span>
          <h2>Your SkillSwap Journey</h2>

          <p>
            Keep learning, share your knowledge, and connect with people
            who have skills you want to learn.
          </p>
        </div>

        <div className="dashboard-actions">
          <a href="#explore">Explore Members</a>
          <a href="#requests">View Requests</a>
          <a href="#learning">Learning Workspace</a>
          <a href="#profile">Edit Profile</a>
        </div>

      </div>

      {/* RECENT ACTIVITY */}
      <div className="dashboard-activity">

        <div className="dashboard-section-heading">
          <span className="dashboard-tag">LATEST UPDATES</span>
          <h2>Recent Activity</h2>
          <p>Your latest requests and completed lessons.</p>
        </div>

        {recentActivity.length === 0 ? (
          <div className="dashboard-empty">
            No activity yet. Start exploring members!
          </div>
        ) : (
          recentActivity.map(activity => (
            <div className="activity-item" key={activity.id}>

              <div className="activity-icon">
                {activity.type === 'lesson' ? '📚' : '📩'}
              </div>

              <div className="activity-info">
                <strong>{activity.title}</strong>
                <p>{activity.description}</p>
                <span className="activity-date">
                  {formatDate(activity.timestamp)}
                </span>
              </div>

              {activity.type === 'lesson' ? (
                <span className="activity-status lesson">
                  Completed
                </span>
              ) : (
                <span
                  className={`activity-status ${
                    activity.status.toLowerCase()
                  }`}
                >
                  {activity.status}
                </span>
              )}

            </div>
          ))
        )}

      </div>

    </section>
  )
}

export default Dashboard
