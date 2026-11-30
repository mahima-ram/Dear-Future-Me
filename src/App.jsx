import './styles/App.css'
import { PenLine, BookOpen, CalendarDays, Menu, X, LockKeyhole} from 'lucide-react'
import {useState, useEffect} from 'react'
import { supabase } from './lib/supabase'
import Auth from './pages/Auth'

function loadLetters() {
    const savedLetters = localStorage.getItem('dearFutureMeLetters')

    if (savedLetters) {
        try {
            const parsedLetters = JSON.parse(savedLetters)

            if (Array.isArray(parsedLetters)) {
                return parsedLetters
            }
        } catch {
            // We'll try to recover the previous draft below.
        }
    }

    // Recover the single draft saved by our earlier version.
    const oldDraft = localStorage.getItem('dearFutureMeDraft')

    if (!oldDraft) {
        return []
    }

    try {
        const parsedDraft = JSON.parse(oldDraft)

        if (parsedDraft && typeof parsedDraft === 'object') {
            return [{
                id: crypto.randomUUID(),
                text: parsedDraft.text ?? '',
                deliveryDate: parsedDraft.deliveryDate ?? '',
                createdAt: parsedDraft.updatedAt ?? new Date().toISOString(),
                updatedAt: parsedDraft.updatedAt ?? new Date().toISOString(),
                status: 'draft',
            }]
        }
    } catch {
        // The old value may have been plain text.
    }

    return [{
        id: crypto.randomUUID(),
        text: oldDraft,
        deliveryDate: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'draft',
    }]
}

function formatDatabaseLetter(row) {
    return {
        id: row.id,
        text: row.text ?? '',
        deliveryDate: row.delivery_date ?? '',
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        status: row.status,
        emailSentAt: row.email_sent_at ?? null,
    }
}

function App() {
    const[menuOpen, setMenuOpen] = useState(false)

    const [currentPage, setCurrentPage] = useState('write')

    const [letters, setLetters] = useState(loadLetters)

    const [activeLetterId, setActiveLetterId] = useState(
        () => letters[0]?.id ?? crypto.randomUUID()
    )

    const activeLetter = letters.find(
        (letter) => letter.id === activeLetterId
    )

    const [letterText, setLetterText] = useState(
        () => activeLetter?.text ?? ''
    )

    const [deliveryDate, setDeliveryDate] = useState(
        () => activeLetter?.deliveryDate ?? ''
    )

    const [draftSaved, setDraftSaved] = useState(
        Boolean(activeLetter)
    )

    const [isEnvelopeOpening, setIsEnvelopeOpening] = useState(false)
    const [isLoadingLetter, setIsLoadingLetter] = useState(false)

    const today = new Date()

    const [session, setSession] = useState(null)
    const [authLoading, setAuthLoading] = useState(true)
    const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

    const [timelineFilter, setTimelineFilter] = useState('all')

    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0'),
    ].join('-')

    const userId = session?.user?.id

    const upcomingLetters = letters
        .filter((letter) =>
            letter.status === 'scheduled' &&
            !letter.emailSentAt &&
            letter.deliveryDate >= todayString
        )
        .sort((a, b) =>
            a.deliveryDate.localeCompare(b.deliveryDate)
        )

    const pendingLetters = letters
        .filter((letter) =>
            letter.status === 'scheduled' &&
            !letter.emailSentAt &&
            letter.deliveryDate < todayString
        )
        .sort((a, b) =>
            a.deliveryDate.localeCompare(b.deliveryDate)
        )

    const draftLetters = letters.filter(
        (letter) => letter.status === 'draft'
    )

    const deliveredLetters = letters
        .filter((letter) => Boolean(letter.emailSentAt))
        .sort((a, b) =>
            b.emailSentAt.localeCompare(a.emailSentAt)
        )

    useEffect(() => {
        // Check whether a user is already signed in
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session)
            setAuthLoading(false)
        })

        // Listen for login and logout events
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            setSession(session)
            setAuthLoading(false)

            if (event === 'PASSWORD_RECOVERY') {
                setIsPasswordRecovery(true)
            }
        })

        // Clean up the listener when the component unmounts
        return () => subscription.unsubscribe()
    }, [])

    useEffect(() => {
        async function loadUserLetters() {
            if (!userId) {
                setLetters([])
                setLetterText('')
                setDeliveryDate('')
                return
            }

            // Fetch this user's letters from Supabase.
            const { data, error } = await supabase
                .from('letters')
                .select('id, user_id, delivery_date, status, created_at, updated_at, email_sent_at')
                .eq('user_id', userId)
                .order('created_at', { ascending: false })

            if (error) {
                console.error('Error loading letters:', error.message)
                return
            }

            // Keep track of letters already stored in the database.
            const databaseLetters = data ?? []
            const databaseLetterIds = new Set(
                databaseLetters.map((letter) => letter.id)
            )

            // Find local letters that haven't been uploaded yet.
            const localLetters = loadLetters()

            const lettersToMigrate = localLetters
                .filter((letter) => !databaseLetterIds.has(letter.id))
                .map((letter) => ({
                    id: letter.id,
                    user_id: userId,
                    text: letter.text,
                    delivery_date: letter.deliveryDate || null,
                    status: letter.status,
                    created_at: letter.createdAt,
                    updated_at: letter.updatedAt,
                }))

            // Upload any missing local letters.
            if (lettersToMigrate.length > 0) {
                const { error: migrationError } = await supabase
                    .from('letters')
                    .insert(lettersToMigrate)

                if (migrationError) {
                    console.error(
                        'Error migrating local letters:',
                        migrationError.message
                    )
                    return
                }
            }

            // Fetch the complete list again after migration.
            const { data: updatedData, error: updatedError } = await supabase
                .from('letters')
                .select('id, user_id, delivery_date, status, created_at, updated_at, email_sent_at')
                .eq('user_id', userId)
                .order('created_at', { ascending: false })

            if (updatedError) {
                console.error('Error refreshing letters:', updatedError.message)
                return
            }

            // Retrieve only contents the user is allowed to read.
            const { data: readableLetters, error: readableError } =
                await supabase.rpc('get_readable_letters')

            if (readableError) {
                console.error(
                    'Error loading readable letters:',
                    readableError.message
                )
                return
            }

            // Match readable contents to their dashboard metadata.
            const readableTextById = new Map(
                (readableLetters ?? []).map((letter) => [
                    letter.id,
                    letter.letter_text,
                ])
            )

            const formattedLetters = (updatedData ?? []).map((row) => ({
                ...formatDatabaseLetter(row),
                text: readableTextById.get(row.id) ?? '',
            }))

            setLetters(formattedLetters)

            if (formattedLetters.length > 0) {
                const currentLetterExists = formattedLetters.some(
                    (letter) => letter.id === activeLetterId
                )

                if (!currentLetterExists) {
                    const firstLetter = formattedLetters[0]

                    setActiveLetterId(firstLetter.id)
                    setLetterText(firstLetter.text)
                    setDeliveryDate(firstLetter.deliveryDate)
                }
            } else if (!activeLetterId) {
                setActiveLetterId(crypto.randomUUID())
                setLetterText('')
                setDeliveryDate('')
            }
        }

        loadUserLetters()
    }, [userId])


    async function handleSignOut() {
        const { error } = await supabase.auth.signOut()

        if (error) {
            console.error('Error signing out:', error.message)
        }
    }

    async function handleDeleteDraft(letter) {
        // Only drafts can be deleted through this action.
        if (letter.status !== 'draft') {
            return
        }

        const confirmed = window.confirm(
            'Are you sure you want to permanently delete this draft?'
        )

        if (!confirmed) {
            return
        }

        const { error } = await supabase
            .from('letters')
            .delete()
            .eq('id', letter.id)
            .eq('user_id', userId)
            .eq('status', 'draft')

        if (error) {
            console.error('Error deleting draft:', error.message)
            alert('Your draft could not be deleted. Please try again.')
            return
        }

        // Remove the deleted draft from the visible collection.
        setLetters((previousLetters) =>
            previousLetters.filter((item) => item.id !== letter.id)
        )

        // Reset the editor if this was the currently selected letter.
        if (activeLetterId === letter.id) {
            setActiveLetterId(crypto.randomUUID())
            setLetterText('')
            setDeliveryDate('')
            setDraftSaved(false)
        }
    }

    async function handleSaveDraft() {
        const now = new Date().toISOString()

        const existingLetter = letters.find(
            (letter) => letter.id === activeLetterId
        )

        console.log('Active letter ID:', activeLetterId)
        console.log('Matched letter:', existingLetter)
        console.log('Email sent timestamp:', existingLetter?.emailSentAt)

        if (existingLetter?.emailSentAt) {
            alert('This letter has already been delivered and cannot be saved as a draft.')
            return
        }

        console.log('Existing letter:', existingLetter)

        const updatedLetter = {
            id: activeLetterId,
            user_id: userId,
            text: letterText,
            delivery_date: deliveryDate || null,
            created_at: existingLetter?.createdAt ?? now,
            updated_at: now,
            status: 'draft',
        }

        const { error } = existingLetter
            ? await supabase
                .from('letters')
                .update({
                    text: updatedLetter.text,
                    delivery_date: updatedLetter.delivery_date,
                    updated_at: updatedLetter.updated_at,
                    status: updatedLetter.status,
                })
                .eq('id', activeLetterId)
                .eq('user_id', userId)
            : await supabase
                .from('letters')
                .insert(updatedLetter)

        if (error) {
            console.error('Error saving draft:', error.message)
            alert('Your draft could not be saved. Please try again.')
            return
        }

        const formattedLetter = {
            id: updatedLetter.id,
            text: updatedLetter.text,
            deliveryDate: updatedLetter.delivery_date ?? '',
            createdAt: updatedLetter.created_at,
            updatedAt: updatedLetter.updated_at,
            status: updatedLetter.status,
            emailSentAt: existingLetter?.emailSentAt ?? null,
        }

        const nextLetters = existingLetter
            ? letters.map((letter) =>
                letter.id === activeLetterId ? formattedLetter : letter
                )
            : [...letters, formattedLetter]

        setLetters(nextLetters)
        setDraftSaved(true)
    }


    async function handleScheduleLetter() {
        if (!letterText.trim()) {
            alert('Please write your letter before scheduling it.')
            return
        }

        if (!deliveryDate) {
            alert('Please choose a delivery date.')
            return
        }

        if (deliveryDate < todayString) {
            alert('Please choose today or a future date.')
            return
        }

        const now = new Date().toISOString()

        const existingLetter = letters.find(
            (letter) => letter.id === activeLetterId
        )

        if (existingLetter?.emailSentAt) {
            alert('This letter has already been delivered and cannot be rescheduled.')
            return
        }

        const scheduledLetter = {
            id: activeLetterId,
            user_id: userId,
            text: letterText,
            delivery_date: deliveryDate,
            created_at: existingLetter?.createdAt ?? now,
            updated_at: now,
            status: 'scheduled',
        }

        const { error } = existingLetter
            ? await supabase
                .from('letters')
                .update({
                    text: scheduledLetter.text,
                    delivery_date: scheduledLetter.delivery_date,
                    updated_at: scheduledLetter.updated_at,
                    status: scheduledLetter.status,
                })
                .eq('id', activeLetterId)
                .eq('user_id', userId)
            : await supabase
                .from('letters')
                .insert(scheduledLetter)

        if (error) {
            console.error('Error scheduling letter:', error.message)
            alert('Your letter could not be scheduled. Please try again.')
            return
        }

        const formattedLetter = {
            id: scheduledLetter.id,
            text: scheduledLetter.text,
            deliveryDate: scheduledLetter.delivery_date,
            createdAt: scheduledLetter.created_at,
            updatedAt: scheduledLetter.updated_at,
            status: scheduledLetter.status,
            emailSentAt: existingLetter?.emailSentAt ?? null,
        }

        const nextLetters = existingLetter
            ? letters.map((letter) =>
                letter.id === activeLetterId ? formattedLetter : letter
            )
            : [...letters, formattedLetter]

        setLetters(nextLetters)
        setDraftSaved(true)
        setCurrentPage('letters')
    }

    function handleNewLetter() {
        const newId = crypto.randomUUID()

        setActiveLetterId(newId)
        setLetterText('')
        setDeliveryDate('')
        setDraftSaved(false)
    }

    function handlePreviewLetter(letter) {
        setActiveLetterId(letter.id)
        setCurrentPage('preview')
    }

    function handleEditLetter(letter) {
        setActiveLetterId(letter.id)
        setLetterText(letter.text)
        setDeliveryDate(letter.deliveryDate)
        setDraftSaved(true)
        setCurrentPage('write')
    }

    async function handleTryOpenLetter() {
        if (
            activeLetter?.deliveryDate &&
            activeLetter.deliveryDate > todayString
        ) {
            setCurrentPage('warning')
        } else {
            await revealLetter()
        }
    }

    async function revealLetter() {
        if (!activeLetter || isLoadingLetter || isEnvelopeOpening) {
            return
        }

        setIsLoadingLetter(true)

        // Retrieve the letter through our protected Supabase function.
        const { data, error } = await supabase.rpc('open_letter', {
            p_letter_id: activeLetter.id,
        })

        if (error) {
            console.error('Error opening letter:', error.message)
            alert('We could not open your letter. Please try again.')
            setIsLoadingLetter(false)
            return
        }

        // A missing result means the letter could not be accessed.
        if (!data || data.length === 0) {
            alert('This letter could not be found or accessed.')
            setIsLoadingLetter(false)
            return
        }

        // Update the selected letter with its retrieved contents.
        const retrievedText = data[0].letter_text

        setLetters((previousLetters) =>
            previousLetters.map((letter) =>
                letter.id === activeLetter.id
                    ? { ...letter, text: retrievedText }
                    : letter
            )
        )

        setIsLoadingLetter(false)
        setCurrentPage('preview')
        setIsEnvelopeOpening(true)

        setTimeout(() => {
            setCurrentPage('read')
            setIsEnvelopeOpening(false)
        }, 1400)
    }

    if (authLoading) {
        return <p>Loading...</p>
    }

    if (isPasswordRecovery) {
        return (
            <Auth
                mode="reset"
                onPasswordResetComplete={() => setIsPasswordRecovery(false)}
            />
        )
    }

    if (!session) {
        return <Auth />
    }

    return (
      <div className="app-layout">
          <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
              <div className="sidebar-brand">
                  Dear Future Me
              </div>


              <nav className="sidebar-nav">
                  <ul>
                      <li>
                          <button
                              type="button"
                              className={`nav-item ${currentPage === 'write' ? 'active' : ''}`}
                              onClick={() => {
                                  setCurrentPage('write')
                                  setMenuOpen(false)
                              }}
                          >
                              <PenLine />
                              <span>Write a Letter</span>
                          </button>
                      </li>

                      <li>
                          <button
                              type="button"
                              className={`nav-item ${currentPage === 'letters' ? 'active' : ''}`}
                              onClick={() => {
                                  setCurrentPage('letters')
                                  setMenuOpen(false)
                              }}
                          >
                              <BookOpen />
                              <span>My Letters</span>
                          </button>
                      </li>

                      <li>
                          <button
                              type="button"
                              className="nav-item"
                              onClick={() => {
                                  setCurrentPage('upcoming')
                                  setMenuOpen(false)
                              }}
                          >
                              <CalendarDays />
                              <span>Upcoming Letters</span>
                          </button>
                      </li>
                  </ul>
              </nav>

              <div className="sidebar-footer">
                  <button
                      className="sign-out-button"
                      onClick={handleSignOut}
                  >
                      Sign Out
                  </button>
              </div>

          </aside>
          <main className="workspace">
              <button
                  type="button"
                  className="mobile-menu-toggle"
                  aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen(!menuOpen)}
                  >
                  {menuOpen ? <X /> : <Menu />}
              </button>
              {currentPage === 'write' && (
                  <>
                  <header className="welcome-section">
                      <p className="welcome-eyebrow">A MOMENT FOR YOURSELF</p>
                      <h1>Good evening.</h1>
                      <p className="welcome-subtitle">
                          Take a moment to write to the person you're becoming.
                      </p>
                      <button type="button" className="save-button" onClick={handleNewLetter}>
                          + New Letter
                      </button>


                  </header>

                  <section className="letter-card">
                      <div className="letter-card-header">
                          <span className="letter-label">A LETTER TO MY FUTURE SELF</span>
                          <span className="letter-date">November 23, 2026</span>
                      </div>

                      <div className="letter-content">
                          <p className="letter-greeting">Dear Future Me,</p>

                          <textarea
                              className="letter-input"
                              placeholder="What's on your mind today? Write about your hopes, your dreams, the little things you don't want to forget..."
                              value={letterText}
                              onChange={(event) => {
                                  setLetterText(event.target.value)
                                  setDraftSaved(false)
                              }}
                          />
                      </div>

                      <div className="letter-card-footer">
                          <span className="writing-note">
                              Your thoughts, your own little time capsule.
                          </span>
                          <span className="draft-indicator"> {draftSaved ? 'Draft saved' : 'Unsaved changes'}</span>
                      </div>
                      <div className = "letter-actions">
                          <div className = "delivery-date">
                              <label htmlFor="delivery-date"> When should this letter find you?</label>
                              <input
                                  id = "delivery-date"
                                  type="date"
                                  min={new Date().toISOString().split('T')[0]}
                                  value={deliveryDate}
                                  onChange={(event) => {
                                      setDeliveryDate(event.target.value)
                                      setDraftSaved(false)
                                  }}
                              />
                          </div>
                          <div className="action-buttons">
                              <button type="button" className="save-button" onClick={handleSaveDraft}>
                                  Save Draft
                              </button>
                              <button type="button" className="schedule-button" onClick={handleScheduleLetter}>
                                  Schedule Letter
                              </button>
                          </div>
                      </div>
                  </section>
                  </>
              )}

              {currentPage === 'letters' && (
                  <section className="my-letters-section">
                      <header className="welcome-section">
                          <p className="welcome-eyebrow">YOUR PERSONAL COLLECTION</p>
                          <h1>My Letters</h1>
                          <p className="welcome-subtitle">
                              Little pieces of who you were, saved for who you'll become.
                          </p>
                      </header>

                      <div className="letters-list-header">
                          <div>
                              <h2>Your collection</h2>
                              <p>Every letter has a moment waiting for it.</p>
                          </div>
                          <span className="letters-count">
                            {draftLetters.length} {draftLetters.length === 1 ? 'letter' : 'letters'}
                        </span>
                      </div>

                      {draftLetters.length === 0 ? (
                          <div className="empty-letters-card">
                              <BookOpen size={30} />
                              <h2>Your story starts here.</h2>
                              <p>
                                  You haven't saved any letters yet. Write a little note
                                  to your future self and it will find a home here.
                              </p>
                              <button
                                  type="button"
                                  className="schedule-button"
                                  onClick={() => {
                                      handleNewLetter()
                                      setCurrentPage('write')
                                  }}
                              >
                                  Write your first letter
                              </button>
                          </div>
                      ) : (
                          <div className="letters-list">
                              {draftLetters.map((letter) => {
                                  const isScheduled = letter.status === 'scheduled'
                                  const isDelivered = Boolean(letter.emailSentAt)
                                  const isSealed =
                                      isScheduled &&
                                      !isDelivered &&
                                      letter.deliveryDate > todayString

                                  const statusLabel = isDelivered
                                      ? 'Delivered'
                                      : isSealed
                                          ? 'Sealed'
                                          : isScheduled
                                              ? 'Delivery pending'
                                              : 'Draft'

                                  const letterTitle = isSealed
                                      ? 'A letter for your future self'
                                      : letter.text.trim()
                                          ? letter.text.trim().slice(0, 55)
                                          : 'Untitled letter'

                                  return (
                                      <article className="saved-letter-card" key={letter.id}>
                                          <div className="saved-letter-info">
                                              <div className="saved-letter-topline">
                                    <span className={`letter-status ${isDelivered ? 'status-delivered' : isSealed ? 'status-sealed' : isScheduled ? 'status-pending' : 'status-draft'}`}>
                                        {statusLabel}
                                    </span>
                                              </div>

                                              <h3>{letterTitle}</h3>

                                              {isSealed ? (
                                                  <div className="sealed-letter-preview">
                                                      <LockKeyhole size={16} />
                                                      <p>Your words are waiting for the right day.</p>
                                                  </div>
                                              ) : (
                                                  <p className="letter-preview-text">
                                                      {letter.text.trim()
                                                          ? `${letter.text.trim().slice(0, 110)}${letter.text.trim().length > 110 ? '…' : ''}`
                                                          : 'This draft is waiting for your words.'}
                                                  </p>
                                              )}

                                              <div className="saved-letter-meta">
                                    <span>
                                        {letter.deliveryDate
                                            ? `Opens ${letter.deliveryDate}`
                                            : 'No delivery date'}
                                    </span>
                                                  <span>
                                        {isDelivered
                                            ? `Emailed ${new Date(letter.emailSentAt).toLocaleDateString()}`
                                            : `Created ${new Date(letter.createdAt).toLocaleDateString()}`}
                                    </span>
                                              </div>
                                          </div>
                                          <div className="letter-card-actions">
                                              <button
                                                  type="button"
                                                  className="save-button"
                                                  onClick={() => {
                                                      if (isScheduled) {
                                                          handlePreviewLetter(letter)
                                                      } else {
                                                          handleEditLetter(letter)
                                                      }
                                                  }}
                                              >
                                                  {isScheduled ? 'View Letter' : 'Edit Draft'}
                                              </button>
                                              {!isScheduled && (
                                                  <button
                                                      type="button"
                                                      className="delete-button"
                                                      onClick={() => handleDeleteDraft(letter)}
                                                  >
                                                      Delete
                                                  </button>
                                              )}
                                          </div>

                                      </article>
                                  )
                              })}
                          </div>
                      )}
                  </section>
              )}


              {currentPage === 'upcoming' && (
                  <section className="upcoming-section">
                      <header className="welcome-section">
                          <p className="welcome-eyebrow">A JOURNEY THROUGH TIME</p>
                          <h1>Your Letter Timeline</h1>
                          <p className="welcome-subtitle">
                              Every thought you've sent forward, and every moment
                              that's bringing it back to you.
                          </p>
                      </header>

                      <div className="letter-stats">
                          <div className="stat-card">
                              <span className="stat-number">{deliveredLetters.length}</span>
                              <span className="stat-label">Letters sent</span>
                              <span className="stat-description">Words from your past self</span>
                          </div>

                          <div className="stat-card">
                              <span className="stat-number">{upcomingLetters.length}</span>
                              <span className="stat-label">Coming up</span>
                              <span className="stat-description">Waiting for their moment</span>
                          </div>

                          <div className="stat-card">
                              <span className="stat-number">{letters.length}</span>
                              <span className="stat-label">Total letters written</span>
                              <span className="stat-description">Every thought you've captured</span>
                          </div>

                          <div className="stat-card">
                              <span className="stat-number">{draftLetters.length}</span>
                              <span className="stat-label">Saved drafts</span>
                              <span className="stat-description">Thoughts still taking shape</span>
                          </div>
                      </div>

                      <div className="timeline-filters">
                          <button
                              className={timelineFilter === 'all' ? 'active' : ''}
                              onClick={() => setTimelineFilter('all')}
                          >
                              All
                          </button>

                          <button
                              className={timelineFilter === 'pending' ? 'active' : ''}
                              onClick={() => setTimelineFilter('pending')}
                          >
                              Awaiting delivery
                          </button>

                          <button
                              className={timelineFilter === 'upcoming' ? 'active' : ''}
                              onClick={() => setTimelineFilter('upcoming')}
                          >
                              Coming up
                          </button>

                          <button
                              className={timelineFilter === 'delivered' ? 'active' : ''}
                              onClick={() => setTimelineFilter('delivered')}
                          >
                              Delivered
                          </button>
                      </div>
                      <>
                      {(timelineFilter === 'all' || timelineFilter === 'pending') && (
                          <section className="timeline-group">
                              <h2>Awaiting delivery</h2>
                              <p>These letters are due but haven't been emailed yet.</p>

                              {pendingLetters.map((letter) => (
                                  <article className="saved-letter-card" key={letter.id}>
                                      <div className="saved-letter-info">
                                          <h3>Delivery pending</h3>
                                          <p>Scheduled for {letter.deliveryDate}</p>
                                      </div>
                                      <div className="letter-card-actions">
                                          <button
                                              type="button"
                                              className="save-button"
                                              onClick={() => handlePreviewLetter(letter)}
                                          >
                                              View Letter
                                          </button>
                                      </div>
                                  </article>
                              ))}
                          </section>
                      )}
                      {(timelineFilter === 'all' || timelineFilter === 'upcoming') && (
                          <section className="timeline-group">
                              <h2>Coming up</h2>
                              <p>Letters waiting for the right moment.</p>

                              {upcomingLetters.length === 0 ? (
                                  <p className="empty-letters">
                                      No upcoming letters yet. Write something for your future self.
                                  </p>
                              ) : (
                                  upcomingLetters.map((letter) => (
                                      <article className="saved-letter-card" key={letter.id}>
                                          <div className="saved-letter-info">
                                              <h3>Sealed letter</h3>
                                              <p>Opens on {letter.deliveryDate}</p>
                                              <span>Waiting for its moment</span>
                                          </div>
                                          <button
                                              type="button"
                                              className="save-button"
                                              onClick={() => handlePreviewLetter(letter)}
                                          >
                                              View Letter
                                          </button>
                                      </article>
                                  ))
                              )}
                          </section>
                      )}
                      {(timelineFilter === 'all' || timelineFilter === 'delivered') && (
                              <section className="timeline-group">
                                  <h2>Already delivered</h2>
                                  <p>Words from your past self, now waiting to be revisited.</p>

                                  {deliveredLetters.length === 0 ? (
                                      <p className="empty-letters">
                                          Your delivered letters will appear here.
                                      </p>
                                  ) : (
                                      deliveredLetters.map((letter) => (
                                          <article className="saved-letter-card" key={letter.id}>
                                              <div className="saved-letter-info">
                                                  <h3>A letter from your past self</h3>
                                                  <p>
                                                      Delivered {new Date(letter.emailSentAt).toLocaleDateString()}
                                                  </p>
                                                  <span>
                                        Scheduled for {letter.deliveryDate}
                                    </span>
                                              </div>
                                              <button
                                                  type="button"
                                                  className="save-button"
                                                  onClick={() => handlePreviewLetter(letter)}
                                              >
                                                  Open Letter
                                              </button>
                                          </article>
                                      ))
                                  )}
                          </section>
                        )}
                      </>
                  </section>
              )}

              {currentPage === 'preview' && activeLetter && (
                  <section className="letter-preview">
                      <p className="welcome-eyebrow">A MESSAGE FROM YOUR PAST SELF</p>

                      <h1>A letter is waiting for you.</h1>

                      <p className="welcome-subtitle">
                          Take a moment. Something you once wanted to remember
                          is waiting here.
                      </p>

                      <div className={`envelope ${isEnvelopeOpening ? 'is-opening' : ''}`}>
                          <div className="envelope-flap"></div>
                          <div className="envelope-seal">D</div>
                      </div>

                      <p className="preview-date">
                          {activeLetter.deliveryDate
                              ? `Written for ${activeLetter.deliveryDate}`
                              : 'A letter without a scheduled date'}
                      </p>

                      <button
                          type="button"
                          className="schedule-button"
                          onClick={handleTryOpenLetter}
                          disabled={isLoadingLetter || isEnvelopeOpening}
                      >
                          {isLoadingLetter ? 'Retrieving letter...' : 'Open Letter'}
                      </button>

                      <button
                          type="button"
                          className="back-button"
                          onClick={() => setCurrentPage('letters')}
                      >
                          Back to My Letters
                      </button>
                  </section>
              )}


              {currentPage === 'warning' && activeLetter && (
                  <section className="early-warning">
                      <p className="welcome-eyebrow">A LITTLE REMINDER</p>

                      <h1>You're opening this one early.</h1>

                      <p className="welcome-subtitle">
                          You promised yourself you'd wait until{' '}
                          {activeLetter.deliveryDate}.
                      </p>

                      <div className="warning-card">
                          <p>
                              Your past self left this letter for a reason.
                              Are you sure you're ready to hear what they had to say?
                          </p>
                      </div>

                      <button
                          type="button"
                          className="schedule-button"
                          onClick={revealLetter}
                          disabled={isLoadingLetter || isEnvelopeOpening}
                      >
                          Open it anyway
                      </button>

                      <button
                          type="button"
                          className="back-button"
                          onClick={() => setCurrentPage('letters')}
                      >
                          I'll wait until the right day
                      </button>
                  </section>
              )}


              {currentPage === 'read' && activeLetter && (
                  <section className="reading-screen">
                      <p className="welcome-eyebrow">A LETTER TO YOUR FUTURE SELF</p>

                      <div className="reading-paper">
                          <p className="letter-greeting">Dear Future Me,</p>

                          <p className="reading-text">
                              {activeLetter.text}
                          </p>

                          <p className="reading-signoff">
                              With love, your past self.
                          </p>
                      </div>

                      <button
                          type="button"
                          className="back-button"
                          onClick={() => setCurrentPage('letters')}
                      >
                          Back to My Letters
                      </button>
                  </section>
              )}


          </main>
      </div>
  );
}

export default App;
