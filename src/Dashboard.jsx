
import { useState, useEffect } from 'react'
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
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let unsubscribeSent = null
    let unsubscribeReceived = null

    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (unsubscribeSent) unsubscribeSent()
      if (unsubscribeReceived) unsubscribeReceived()

      setUser(currentUser)
      setSent([])
      setReceived([])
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
            setSent(
              snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
              }))
            )
            setLoading(false)
          },
          error => {
            console.error(error)
            setLoading(false)
          }
        )

        unsubscribeReceived = onSnapshot(
          receivedQuery,
          snapshot => {
            setReceived(
              snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
              }))
            )
            setLoading(false)
          },
          error => {
            console.error(error)
            setLoading(false)
          }
        )
      } catch (error) {
        console.error('Dashboard error:', error)
        setLoading(false)
      }
    })

    return () => {
      unsubscribeAuth()
      if (unsubscribeSent) unsubscribeSent()
      if (unsubscribeReceived) unsubscribeReceived()
    }
  }, [])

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

  const accepted = new Map(
    [...sent, ...received]
      .filter(request => request.status === 'Accepted')
      .map(request => [request.id, request])
  ).size

  const recentActivity = Array.from(
    new Map([...sent, ...received].map(item => [item.id, item])).values()
  )
    .sort((a, b) => {
      const timeA = a.createdAt?.seconds || 0
      const timeB = b.createdAt?.seconds || 0
      return timeB - timeA
    })
    .slice(0, 5)

  if (loading) {
    return <div className="dashboard-page dashboard-loading">Loading dashboard...</div>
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
      <div className="dashboard-heading">
        <span className="dashboard-tag">YOUR WORKSPACE</span>
        <h1>Welcome back, {profile?.name || user.displayName || 'Learner'} 👋</h1>
        <p>Track your learning journey and manage your skill exchanges.</p>
      </div>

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
          <p>Accepted Exchanges</p>
        </div>
      </div>

      <div className="dashboard-bottom">
        <div className="dashboard-welcome">
          <h2>Your SkillSwap Journey</h2>
          <p>
            Keep learning, share your knowledge, and connect with people
            who have skills you want to learn.
          </p>
        </div>

        <div className="dashboard-actions">
          <a href="#explore">Explore Members</a>
          <a href="#requests">View Requests</a>
          <a href="#profile">Edit Profile</a>
        </div>
      </div>

      <div className="dashboard-activity">
        <h2>Recent Activity</h2>
        <p>Your latest skill exchange requests.</p>

        {recentActivity.length === 0 ? (
          <div className="dashboard-empty">
            No activity yet. Start exploring members!
          </div>
        ) : (
          recentActivity.map(request => {
            const isSent = request.fromUid === user.uid

            return (
              <div className="activity-item" key={request.id}>
                <div className="activity-icon">
                  {request.status === 'Accepted' ? '🤝' : '📩'}
                </div>

                <div className="activity-info">
                  <strong>
                    {isSent
                      ? `You sent a request to ${request.toName || 'a member'}`
                      : `${request.fromName || 'A member'} sent you a request`}
                  </strong>
                  <p>Skill: {request.skill || 'Skill exchange'}</p>
                </div>

                <span className={`activity-status ${request.status?.toLowerCase()}`}>
                  {request.status || 'Pending'}
                </span>
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}

export default Dashboard
