
import { useState, useEffect, useRef } from 'react'

import { auth, db } from './firebase'
import { onAuthStateChanged } from 'firebase/auth'

import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  serverTimestamp
} from 'firebase/firestore'

import './Chat.css'

function Chat() {
  const [currentUser, setCurrentUser] = useState(null)
  const [connections, setConnections] = useState([])
  const [selectedConnection, setSelectedConnection] = useState(null)
  const [messages, setMessages] = useState([])
  const [lastMessages, setLastMessages] = useState({})
  const [messageInput, setMessageInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const messagesEndRef = useRef(null)

  // AUTHENTICATION AND CONNECTIONS
  useEffect(() => {
    let unsubscribeSent
    let unsubscribeReceived

    const unsubscribeAuth = onAuthStateChanged(auth, user => {
      setCurrentUser(user)
      setConnections([])
      setSelectedConnection(null)
      setMessages([])
      setLastMessages({})
      setLoading(true)

      if (!user) {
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

      let sent = []
      let received = []
      let sentLoaded = false
      let receivedLoaded = false

      const mergeConnections = () => {
        const unique = Array.from(
          new Map(
            [...sent, ...received].map(item => [item.id, item])
          ).values()
        )

        setConnections(unique)

        if (sentLoaded && receivedLoaded) {
          setLoading(false)
        }
      }

      unsubscribeSent = onSnapshot(
        sentQuery,
        snapshot => {
          sent = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
          }))

          sentLoaded = true
          mergeConnections()
        },
        err => {
          console.error(err)
          setError('Could not load your connections.')
          setLoading(false)
        }
      )

      unsubscribeReceived = onSnapshot(
        receivedQuery,
        snapshot => {
          received = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
          }))

          receivedLoaded = true
          mergeConnections()
        },
        err => {
          console.error(err)
          setError('Could not load your connections.')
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

  // LATEST MESSAGE PREVIEW FOR EACH CONNECTION
  useEffect(() => {
    if (!connections.length) {
      setLastMessages({})
      return
    }

    const unsubscribers = connections.map(connection => {
      const latestQuery = query(
        collection(
          db,
          'requests',
          connection.id,
          'messages'
        ),
        orderBy('createdAt', 'desc'),
        limit(1)
      )

      return onSnapshot(
        latestQuery,
        snapshot => {
          const latest = snapshot.docs[0]

          setLastMessages(previous => ({
            ...previous,
            [connection.id]: latest
              ? { id: latest.id, ...latest.data() }
              : null
          }))
        },
        err => {
          console.error(err)
        }
      )
    })

    return () => {
      unsubscribers.forEach(unsubscribe => unsubscribe())
    }
  }, [connections])

  // REAL-TIME MESSAGES
  useEffect(() => {
    if (!selectedConnection) {
      setMessages([])
      return
    }

    setMessagesLoading(true)

    const messagesQuery = query(
      collection(
        db,
        'requests',
        selectedConnection.id,
        'messages'
      ),
      orderBy('createdAt', 'asc')
    )

    const unsubscribe = onSnapshot(
      messagesQuery,
      snapshot => {
        setMessages(
          snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
          }))
        )

        setMessagesLoading(false)
      },
      err => {
        console.error(err)
        setError('Could not load messages. Check your Firestore rules.')
        setMessagesLoading(false)
      }
    )

    return () => unsubscribe()
  }, [selectedConnection])

  // SCROLL TO LATEST MESSAGE
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth'
    })
  }, [messages])

  // GET PARTNER NAME
  const getPartnerName = connection => {
    if (!currentUser) return 'Learning Partner'

    return connection.fromUid === currentUser.uid
      ? connection.toName || 'Learning Partner'
      : connection.fromName || 'Learning Partner'
  }

  // FORMAT TIME
  const formatTime = timestamp => {
    if (!timestamp?.toDate) return 'Just now'

    return timestamp.toDate().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // FORMAT DATE
  const formatDate = timestamp => {
    if (!timestamp?.toDate) return ''

    return timestamp.toDate().toLocaleDateString([], {
      day: 'numeric',
      month: 'short'
    })
  }

  // LATEST MESSAGE PREVIEW
  const getMessagePreview = connection => {
    const latest = lastMessages[connection.id]

    if (!latest) return 'Start a conversation'

    const prefix =
      latest.senderUid === currentUser?.uid ? 'You: ' : ''

    return prefix + (latest.text || '')
  }

  // SEND MESSAGE
  const sendMessage = async e => {
    e.preventDefault()

    if (!currentUser || !selectedConnection || sending) return

    const text = messageInput.trim()

    if (!text) return

    if (text.length > 2000) {
      setError('Message must be under 2000 characters.')
      return
    }

    setSending(true)
    setError('')

    try {
      const senderName =
        currentUser.uid === selectedConnection.fromUid
          ? selectedConnection.fromName
          : selectedConnection.toName

      await addDoc(
        collection(
          db,
          'requests',
          selectedConnection.id,
          'messages'
        ),
        {
          text,
          senderUid: currentUser.uid,
          senderName: senderName || 'Learning Partner',
          createdAt: serverTimestamp()
        }
      )

      setMessageInput('')
    } catch (err) {
      console.error(err)
      setError('Message could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <section className="chat-page" id="chat">
        <div className="chat-loading">
          <div className="chat-spinner"></div>
          <p>Loading your conversations...</p>
        </div>
      </section>
    )
  }

  return (
    <section className="chat-page" id="chat">

      <div className="chat-heading">
        <span className="chat-tag">STAY CONNECTED</span>
        <h1>Your Messages</h1>
        <p>Communicate, collaborate and grow with your learning partners.</p>
      </div>

      {error && (
        <div className="chat-error">
          {error}
          <button onClick={() => setError('')}>×</button>
        </div>
      )}

      {!currentUser ? (
        <div className="chat-login-message">
          <div className="chat-empty-icon">✉</div>
          <h2>Login to access your messages</h2>
          <p>Your conversations with accepted connections will appear here.</p>
        </div>
      ) : (
        <div className="chat-layout">

          {/* CONNECTION SIDEBAR */}
          <aside className="chat-sidebar">

            <div className="chat-sidebar-heading">
              <div>
                <h3>Conversations</h3>
                <p>{connections.length} accepted connections</p>
              </div>
              <span className="chat-online-dot"></span>
            </div>

            {connections.length === 0 ? (
              <div className="chat-no-connections">
                <div className="chat-empty-icon">♧</div>
                <h3>No connections yet</h3>
                <p>Accept a connection request to start chatting.</p>
              </div>
            ) : (
              <div className="chat-contact-list">
                {connections.map(connection => {
                  const latest = lastMessages[connection.id]

                  return (
                    <button
                      key={connection.id}
                      className={`chat-contact ${
                        selectedConnection?.id === connection.id
                          ? 'active'
                          : ''
                      }`}
                      onClick={() => {
                        setSelectedConnection(connection)
                        setError('')
                      }}
                    >
                      <span className="chat-avatar">
                        {getPartnerName(connection).charAt(0).toUpperCase()}
                      </span>

                      <span className="chat-contact-info">
                        <span className="chat-contact-top">
                          <strong>{getPartnerName(connection)}</strong>

                          {latest && (
                            <small>
                              {formatDate(latest.createdAt)}
                            </small>
                          )}
                        </span>

                        <span className="chat-preview">
                          {getMessagePreview(connection)}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </aside>

          {/* CHAT WINDOW */}
          <main className="chat-window">

            {!selectedConnection ? (
              <div className="chat-placeholder">
                <div className="chat-placeholder-icon">✉</div>
                <h2>Select a conversation</h2>
                <p>Choose a learning partner to start messaging.</p>
              </div>
            ) : (
              <>
                {/* CHAT HEADER */}
                <div className="chat-window-heading">
                  <div className="chat-avatar">
                    {getPartnerName(selectedConnection).charAt(0).toUpperCase()}
                  </div>

                  <div className="chat-partner-info">
                    <h3>{getPartnerName(selectedConnection)}</h3>
                    <span>
                      <i></i>
                      Accepted connection
                    </span>
                  </div>
                </div>

                {/* MESSAGES */}
                <div className="chat-messages">

                  {messagesLoading ? (
                    <div className="chat-message-status">
                      Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="chat-empty">
                      <div className="chat-empty-icon">✉</div>
                      <h3>Start a conversation</h3>
                      <p>Send your first message to your learning partner.</p>
                    </div>
                  ) : (
                    messages.map(message => {
                      const ownMessage =
                        message.senderUid === currentUser.uid

                      return (
                        <div
                          key={message.id}
                          className={`chat-message ${
                            ownMessage ? 'own-message' : 'other-message'
                          }`}
                        >
                          <div className="chat-message-bubble">
                            <p>{message.text}</p>

                            <span>
                              {formatTime(message.createdAt)}
                            </span>
                          </div>
                        </div>
                      )
                    })
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* MESSAGE INPUT */}
                <form
                  className="chat-input-area"
                  onSubmit={sendMessage}
                >
                  <input
                    type="text"
                    maxLength={2000}
                    placeholder="Write your message..."
                    value={messageInput}
                    onChange={e => setMessageInput(e.target.value)}
                    disabled={sending}
                  />

                  <button
                    type="submit"
                    disabled={!messageInput.trim() || sending}
                  >
                    {sending ? 'Sending...' : 'Send'}
                    <span>➤</span>
                  </button>
                </form>
              </>
            )}

          </main>
        </div>
      )}
    </section>
  )
}

export default Chat
