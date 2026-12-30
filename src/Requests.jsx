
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
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore'

import './Requests.css'

function Requests() {
  const [requests, setRequests] = useState([])
  const [currentUser, setCurrentUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [processingId, setProcessingId] = useState(null)
  const [activeFilter, setActiveFilter] = useState('All')

  useEffect(() => {
    let unsubscribeSent = null
    let unsubscribeReceived = null

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user)
      setRequests([])
      setError('')

      if (unsubscribeSent) unsubscribeSent()
      if (unsubscribeReceived) unsubscribeReceived()

      if (!user) {
        setLoading(false)
        return
      }

      setLoading(true)

      const sentQuery = query(
        collection(db, 'requests'),
        where('fromUid', '==', user.uid)
      )

      const receivedQuery = query(
        collection(db, 'requests'),
        where('toUid', '==', user.uid)
      )

      let sent = []
      let received = []

      const updateRequests = () => {
        const combined = [...sent, ...received]

        const unique = Array.from(
          new Map(combined.map(item => [item.id, item])).values()
        )

        unique.sort((a, b) => {
          const timeA = a.createdAt?.seconds || 0
          const timeB = b.createdAt?.seconds || 0
          return timeB - timeA
        })

        setRequests(unique)
      }

      unsubscribeSent = onSnapshot(
        sentQuery,
        (snapshot) => {
          sent = snapshot.docs.map(document => ({
            id: document.id,
            ...document.data()
          }))

          updateRequests()
          setLoading(false)
        },
        (err) => {
          console.error(err)
          setError('Could not load sent requests.')
          setLoading(false)
        }
      )

      unsubscribeReceived = onSnapshot(
        receivedQuery,
        (snapshot) => {
          received = snapshot.docs.map(document => ({
            id: document.id,
            ...document.data()
          }))

          updateRequests()
          setLoading(false)
        },
        (err) => {
          console.error(err)
          setError('Could not load received requests.')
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

  const updateStatus = async (id, status) => {
    setProcessingId(id)
    setError('')

    try {
      await updateDoc(doc(db, 'requests', id), {
        status,
        updatedAt: serverTimestamp()
      })
    } catch (err) {
      console.error(err)
      setError('Could not update request. Please try again.')
    } finally {
      setProcessingId(null)
    }
  }

  const removeRequest = async (id) => {
    setProcessingId(id)
    setError('')

    try {
      await deleteDoc(doc(db, 'requests', id))
    } catch (err) {
      console.error(err)
      setError('Could not remove request. Please try again.')
    } finally {
      setProcessingId(null)
    }
  }

  const incoming = requests.filter(
    request => request.toUid === currentUser?.uid
  )

  const outgoing = requests.filter(
    request => request.fromUid === currentUser?.uid
  )

  const pending = requests.filter(
    request => request.status === 'Pending'
  )

  const accepted = requests.filter(
    request => request.status === 'Accepted'
  )

  const filteredRequests = requests.filter(request => {
    if (activeFilter === 'Incoming') {
      return request.toUid === currentUser?.uid
    }

    if (activeFilter === 'Outgoing') {
      return request.fromUid === currentUser?.uid
    }

    if (activeFilter === 'Pending') {
      return request.status === 'Pending'
    }

    if (activeFilter === 'Accepted') {
      return request.status === 'Accepted'
    }

    return true
  })

  return (
    <section className="requests-page" id="requests">

      <div className="requests-heading">
        <span className="requests-tag">YOUR ACTIVITY</span>
        <h1>Exchange Requests</h1>
        <p>Track your connections and manage your learning journey.</p>
      </div>

      {!currentUser && !loading ? (
        <div className="requests-empty">
          <div className="empty-icon">🔐</div>
          <h3>Login Required</h3>
          <p>Please log in to view your exchange requests.</p>
        </div>
      ) : (
        <>
          <div className="request-stats">

            <div className="request-stat-card">
              <span className="stat-icon">📨</span>
              <div>
                <h3>{incoming.length}</h3>
                <p>Incoming</p>
              </div>
            </div>

            <div className="request-stat-card">
              <span className="stat-icon">📤</span>
              <div>
                <h3>{outgoing.length}</h3>
                <p>Outgoing</p>
              </div>
            </div>

            <div className="request-stat-card">
              <span className="stat-icon">⏳</span>
              <div>
                <h3>{pending.length}</h3>
                <p>Pending</p>
              </div>
            </div>

            <div className="request-stat-card">
              <span className="stat-icon">✓</span>
              <div>
                <h3>{accepted.length}</h3>
                <p>Accepted</p>
              </div>
            </div>

          </div>

          <div className="requests-toolbar">
            <div>
              <h2>All Requests</h2>
              <p>Manage your exchange activity</p>
            </div>

            <div className="request-filters">
              {['All', 'Incoming', 'Outgoing', 'Pending', 'Accepted'].map(filter => (
                <button
                  key={filter}
                  className={activeFilter === filter ? 'filter-active' : ''}
                  onClick={() => setActiveFilter(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="request-error">{error}</p>
          )}

          {loading ? (
            <div className="requests-empty">
              <div className="empty-icon">⏳</div>
              <h3>Loading requests...</h3>
              <p>Your exchange activity will appear here.</p>
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="requests-empty">
              <div className="empty-icon">📭</div>
              <h3>No requests found</h3>
              <p>
                {requests.length === 0
                  ? 'Explore members and send your first learning request!'
                  : 'There are no requests in this category.'}
              </p>

              <a href="#explore" className="explore-request-btn">
                Explore Members
              </a>
            </div>
          ) : (
            <div className="requests-list">

              {filteredRequests.map(request => {
                const isIncoming = request.toUid === currentUser.uid

                const personName = isIncoming
                  ? request.fromName
                  : request.toName

                const isProcessing = processingId === request.id

                const mode = request.mode || 'Mutual Skill Exchange'

                const isOneWay = mode === 'One-way Teaching'

                const requestedSkill =
                  request.requestedSkill || request.skill || 'Skill not specified'

                const offeredSkill =
                  request.offeredSkill || ''

                return (
                  <div className="request-card" key={request.id}>

                    <div className="request-card-top">

                      <div className="request-avatar">
                        {personName?.charAt(0)?.toUpperCase() || '?'}
                      </div>

                      <div className="request-person">
                        <h3>{personName || 'SkillSwap Member'}</h3>

                        <span>
                          {isIncoming
                            ? 'Incoming request'
                            : 'You sent a request'}
                        </span>
                      </div>

                      <span className={`status-${(request.status || 'Pending').toLowerCase()}`}>
                        {request.status || 'Pending'}
                      </span>

                    </div>

                    <div className="request-mode">
                      <span className="request-mode-label">
                        LEARNING MODE
                      </span>

                      <h3>
                        {isOneWay
                          ? '📚 One-way Teaching'
                          : '🔄 Mutual Skill Exchange'}
                      </h3>

                      <p>
                        {isOneWay
                          ? 'One member teaches and the other member learns.'
                          : 'Both members teach and learn from each other.'}
                      </p>
                    </div>

                    <div className="request-skill-details">

                      <div className="request-skill">
                        <span>
                          {isIncoming
                            ? 'THEY WILL TEACH YOU'
                            : 'YOU WILL LEARN'}
                        </span>

                        <p>{requestedSkill}</p>
                      </div>

                      {!isOneWay && (
                        <div className="request-skill">
                          <span>
                            {isIncoming
                              ? 'YOU WILL TEACH THEM'
                              : 'THEY WILL LEARN'}
                          </span>

                          <p>
                            {offeredSkill || 'Skill details unavailable'}
                          </p>
                        </div>
                      )}

                    </div>

                    <div className="request-card-bottom">

                      {isIncoming && request.status === 'Pending' ? (
                        <div className="request-actions">

                          <button
                            className="accept-request"
                            disabled={isProcessing}
                            onClick={() => updateStatus(request.id, 'Accepted')}
                          >
                            {isProcessing ? 'Please wait...' : '✓ Accept'}
                          </button>

                          <button
                            className="reject-request"
                            disabled={isProcessing}
                            onClick={() => updateStatus(request.id, 'Rejected')}
                          >
                            Reject
                          </button>

                        </div>
                      ) : (
                        <span className="request-direction">
                          {isIncoming ? 'Received by you' : 'Sent by you'}
                        </span>
                      )}

                      <button
                        className="cancel-request"
                        disabled={isProcessing}
                        onClick={() => removeRequest(request.id)}
                      >
                        Remove
                      </button>

                    </div>

                  </div>
                )
              })}

            </div>
          )}
        </>
      )}

    </section>
  )
}

export default Requests
