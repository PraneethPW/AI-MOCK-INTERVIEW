import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  CheckCheck,
  ChevronDown,
  FileText,
  Menu,
  MessageCircle,
  MoveUpRight,
  Plus,
  Sparkles,
  X,
} from 'lucide-react'
import { Logo } from '../components/UI'
import { Orb } from '../components/Orb'
const faqs = [
  [
    'How does a resume become an interview?',
    'Upload a PDF, DOCX, or TXT resume, or paste its text. INTERPREPAI identifies the experience and skills in it, then uses those details to create your first question. Add a target role and job description to focus the session.',
  ],
  [
    'Does it actually ask follow-up questions?',
    'Yes. The interviewer receives your resume, earlier questions, and answer history. It asks follow-ups about details in your answer, then moves to another relevant topic. You can choose a 4, 6, or 8 question session, including follow-ups.',
  ],
  [
    'Can I speak my answers?',
    'Yes. Choose Video interview after uploading your resume, allow camera and microphone access, then record your spoken answer. Use a computer webcam or open the app on your phone for its front or rear camera. Your browser turns speech into answer text where supported; you can also edit or type your answer. Video stays in this browser for replay and download.',
  ],
  [
    'What happens to my resume?',
    'The extracted text is stored in your private workspace. When AI is enabled, resume text and interview answers are sent to the configured AI provider to generate questions and feedback. You can delete your resume and sessions from your workspace.',
  ],
  [
    'Do I need an account to start?',
    'Yes. Create an account or log in to open your personal resume and interview space. Your resumes, interview history, and feedback are saved to your account so you can return from another device.',
  ],
]
export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [faqOpen, setFaqOpen] = useState<number | null>(0)
  const section = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const { scrollYProgress: heroProgress } = useScroll({
    target: section,
    offset: ['start start', 'end start'],
  })
  const sceneY = useTransform(heroProgress, [0, 1], [0, reduced ? 0 : 100])
  const sceneRotate = useTransform(heroProgress, [0, 1], [0, reduced ? 0 : -5])
  return (
    <div className="landing">
      <motion.div className="scroll-progress" style={{ scaleX: scrollYProgress }} />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="landing-header">
        <Logo />
        <nav className={menuOpen ? 'nav-open' : ''} aria-label="Main navigation">
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>
            How it works
          </a>
          <a href="#features" onClick={() => setMenuOpen(false)}>
            The experience
          </a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>
            FAQs
          </a>
        </nav>
        <div className="nav-actions">
          <Link to="/login" className="sign-in-link">
            Log in
          </Link>
          <Link to="/login" className="button button-dark button-small">
            Get started <ArrowUpRight size={16} />
          </Link>
          <button
            className="icon-button mobile-only"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>
      <main id="main">
        <section className="hero section-wrap" ref={section}>
          <div className="hero-copy">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="hero-eyebrow"
            >
              <span className="status-dot" />
              AI RESUME &amp; INTERVIEW PLATFORM
            </motion.div>
            <motion.h1
              initial={reduced ? false : { opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.7 }}
            >
              Big ambitions.
              <br />
              Better answers.
              <br />
              <span className="hero-accent">
                Your next move.
                <svg viewBox="0 0 460 18" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M3 13Q200-4 454 7" />
                </svg>
              </span>
            </motion.h1>
            <motion.p
              className="hero-description"
              initial={reduced ? false : { opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22 }}
            >
              Your resume tells a story. Let’s make sure you can tell it.
              <br className="desktop-only" /> Turn your experience into a personalised AI interview
              <br className="desktop-only" /> that listens, follows up, and helps you grow.
            </motion.p>
            <div className="hero-buttons">
              <Link to="/login" className="button button-dark button-large">
                Prepare for your next move <ArrowUpRight size={20} />
              </Link>
              <a href="#how-it-works" className="circle-link">
                <span>
                  <ArrowDown size={18} />
                </span>
                See how it works
              </a>
            </div>
            <div className="hero-fine">
              <span>
                <Check size={14} /> Your own preparation space
              </span>
              <span>
                <Check size={14} /> Made around your resume
              </span>
            </div>
          </div>
          <motion.div
            className="hero-visual"
            style={{ y: sceneY, rotate: sceneRotate }}
            initial={reduced ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
          >
            <div className="scene-coordinate">01 / YOUR POTENTIAL, IN MOTION</div>
            <div className="scene-grid" />
            <div className="scene-radial" />
            <Orb />
            <div className="float-card resume-float">
              <div className="float-icon">
                <FileText size={20} />
              </div>
              <div>
                <strong>Your experience.pdf</strong>
                <span>Not just read. Understood.</span>
              </div>
              <span className="file-check">
                <Check size={13} />
              </span>
            </div>
            <div className="orbit-label">
              <span className="status-dot" />
              PERSONALISED TO YOU
            </div>
            <div className="float-card question-float">
              <div className="question-float-label">
                <AudioLines size={16} />
                <span>YOUR AI INTERVIEWER</span>
                <span className="live-dot" />
              </div>
              <p>
                “You built this. What was the
                <br className="desktop-only" /> toughest decision you made?”
              </p>
              <div className="waveform">
                {[
                  12, 20, 31, 18, 38, 25, 14, 32, 44, 23, 35, 18, 27, 39, 16, 29, 20, 35, 13, 23, 31, 15, 24,
                  12,
                ].map((h, i) => (
                  <i key={i} style={{ height: h, animationDelay: `${i * 0.08}s` }} />
                ))}
                <span>Listening to your story</span>
              </div>
            </div>
            <div className="scene-bottom">
              <span>BUILT ON YOUR EXPERIENCE.</span>
              <MoveUpRight size={18} />
            </div>
          </motion.div>
        </section>
        <section className="promise-strip section-wrap">
          <span className="eyebrow">
            A LITTLE PRACTICE.
            <br />A DIFFERENT POSSIBILITY.
          </span>
          <div>
            <FileText size={20} />
            <span>Resume aware</span>
          </div>
          <div>
            <MessageCircle size={20} />
            <span>Conversation driven</span>
          </div>
          <div>
            <Sparkles size={20} />
            <span>Feedback that moves you</span>
          </div>
        </section>
        <section id="how-it-works" className="process-section section-wrap">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                <span className="tiny-square" /> THE PROCESS
              </p>
              <h2>
                From “looks good on paper”
                <br />
                to <span className="serif">“let’s talk.”</span>
              </h2>
            </div>
            <p>
              Three simple steps.
              <br />
              One more prepared version of you.
            </p>
          </div>
          <div className="steps-grid">
            {[
              {
                n: '01',
                title: 'Bring your story.',
                text: 'Upload your resume. We connect the dots between your skills, projects, and experience.',
                icon: FileText,
                tag: 'PDF, DOCX OR TXT',
                cls: 'step-resume',
              },
              {
                n: '02',
                title: 'Have a real conversation.',
                text: 'Practise questions about your actual experience, with follow-ups that go a little deeper.',
                icon: MessageCircle,
                tag: 'ADAPTS WITH EVERY ANSWER',
                cls: 'step-chat',
              },
              {
                n: '03',
                title: 'Make your next leap.',
                text: 'See what landed, what needs work, and exactly what to practise before the real thing.',
                icon: MoveUpRight,
                tag: 'CLEAR, ACTIONABLE FEEDBACK',
                cls: 'step-feedback',
              },
            ].map((step, i) => (
              <motion.article
                className={`step-card ${step.cls}`}
                key={step.n}
                initial={reduced ? false : { opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: i * 0.1 }}
              >
                <div className="step-top">
                  <span>{step.n}</span>
                  <step.icon size={20} />
                </div>
                <div className="step-illustration" aria-hidden="true">
                  {i === 0 ? (
                    <div className="mini-resume">
                      <div className="mini-avatar" />
                      <b>YOUR STORY</b>
                      <i />
                      <i />
                      <i />
                      <div className="mini-tags">
                        <span>Skills</span>
                        <span>Experience</span>
                      </div>
                      <span className="mini-resume-tick">
                        <Check size={20} />
                      </span>
                    </div>
                  ) : i === 1 ? (
                    <div className="mini-conversation">
                      <span>Tell me about your project.</span>
                      <span>I built a better way to…</span>
                      <span>What made you choose that?</span>
                    </div>
                  ) : (
                    <div className="mini-growth">
                      <div className="growth-bars">
                        {[30, 44, 38, 62, 78, 96].map((h, j) => (
                          <span key={j} style={{ height: h }} />
                        ))}
                      </div>
                      <div className="growth-caption">
                        <ArrowUpRight size={17} /> A little better. Every time.
                      </div>
                    </div>
                  )}
                </div>
                <span className="card-tag">{step.tag}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </motion.article>
            ))}
          </div>
        </section>
        <section id="features" className="feature-section">
          <div className="section-wrap feature-inner">
            <div className="feature-copy">
              <p className="eyebrow">
                <span className="tiny-square" /> MORE THAN A QUESTION BANK
              </p>
              <h2>
                A conversation.
                <br />
                <span className="serif">With context.</span>
              </h2>
              <p>
                Because your experience deserves more than generic questions. Every session starts with your
                resume, and every answer shapes what comes next.
              </p>
              <ul className="feature-list">
                <li>
                  <span>
                    <CheckCheck size={19} />
                  </span>
                  <div>
                    <h3>Your projects. Your questions.</h3>
                    <p>Explore the decisions and skills behind your actual work.</p>
                  </div>
                </li>
                <li>
                  <span>
                    <MessageCircle size={19} />
                  </span>
                  <div>
                    <h3>Follow-ups that go somewhere.</h3>
                    <p>Build on your answers and get comfortable going deeper.</p>
                  </div>
                </li>
                <li>
                  <span>
                    <Sparkles size={19} />
                  </span>
                  <div>
                    <h3>Useful feedback. Clear next steps.</h3>
                    <p>Understand your answers through specific, practical coaching.</p>
                  </div>
                </li>
              </ul>
              <Link to="/login" className="button button-lime">
                Meet your next interview <ArrowUpRight size={18} />
              </Link>
            </div>
            <motion.div
              className="conversation-demo"
              initial={reduced ? false : { opacity: 0, y: 40, rotate: 3 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0 }}
              viewport={{ once: true, amount: 0.2 }}
            >
              <div className="demo-top">
                <span>
                  <AudioLines size={18} /> A conversation built around you
                </span>
                <span className="demo-example">ILLUSTRATIVE EXAMPLE</span>
              </div>
              <div className="demo-resume">
                <FileText size={17} />
                <div>
                  <strong>From your resume</strong>
                  <p>“Built a real-time collaboration app.”</p>
                </div>
                <Check size={17} />
              </div>
              <div className="demo-message">
                <span className="demo-avatar ai-avatar">
                  <AudioLines size={17} />
                </span>
                <div>
                  <span>INTERPREPAI</span>
                  <p>How did you keep updates in sync across users?</p>
                </div>
              </div>
              <div className="demo-message user-message">
                <span className="demo-avatar">YOU</span>
                <div>
                  <span>YOUR ANSWER</span>
                  <p>
                    I used WebSockets for real-time events, with optimistic updates to keep the UI responsive.
                  </p>
                </div>
              </div>
              <div className="followup-connector">
                <span /> <span>THIS ANSWER SHAPES THE NEXT QUESTION</span>
              </div>
              <div className="demo-message followup-message">
                <span className="demo-avatar ai-avatar">
                  <AudioLines size={17} />
                </span>
                <div>
                  <span>
                    THE FOLLOW-UP <Sparkles size={12} />
                  </span>
                  <p>What happened when an optimistic update failed? How did you handle that?</p>
                </div>
              </div>
              <div className="demo-bottom">
                <span className="status-dot" /> A little deeper. A lot more prepared.
              </div>
            </motion.div>
          </div>
        </section>
        <section className="practice-section section-wrap">
          <div className="practice-statement">
            <p className="eyebrow">PREPARATION, WITH INTENTION</p>
            <h2>
              You’ve done the work.
              <br />
              Now find the words.
            </h2>
            <p>A space to pause, practise, and turn your experience into answers you feel good about.</p>
          </div>
          <div className="practice-notes">
            <article>
              <span>01</span>
              <div>
                <h3>Set your direction</h3>
                <p>Choose your role, difficulty, and session length. Add a job description for more focus.</p>
              </div>
              <ArrowUpRight size={20} />
            </article>
            <article>
              <span>02</span>
              <div>
                <h3>Prepare at your pace</h3>
                <p>
                  Record on camera, type, or dictate. Review before you submit. Return to your saved session
                  when you’re ready.
                </p>
              </div>
              <ArrowUpRight size={20} />
            </article>
            <article>
              <span>03</span>
              <div>
                <h3>See your progress</h3>
                <p>Keep your interview history and download feedback to take your next practice further.</p>
              </div>
              <ArrowUpRight size={20} />
            </article>
          </div>
        </section>
        <section id="faq" className="faq-section section-wrap">
          <div>
            <p className="eyebrow">
              <span className="tiny-square" /> GOOD QUESTIONS
            </p>
            <h2>
              A little more
              <br />
              <span className="serif">clarity.</span>
            </h2>
          </div>
          <div className="faq-list">
            {faqs.map(([q, a], i) => (
              <article className={`faq-item ${faqOpen === i ? 'expanded' : ''}`} key={q}>
                <h3>
                  <button
                    aria-expanded={faqOpen === i}
                    aria-controls={`faq-${i}`}
                    onClick={() => setFaqOpen(faqOpen === i ? null : i)}
                  >
                    {q}
                    <Plus size={20} />
                  </button>
                </h3>
                <div id={`faq-${i}`} hidden={faqOpen !== i}>
                  <p>{a}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="cta-section section-wrap">
          <div className="cta-spark" aria-hidden="true">
            ✳
          </div>
          <p className="eyebrow">YOUR FUTURE SELF WILL THANK YOU.</p>
          <h2>
            Ready for your
            <br />
            <span className="serif">next chapter?</span>
          </h2>
          <p>Bring your resume. We’ll bring the questions.</p>
          <Link to="/login" className="button button-dark button-large">
            Let’s make your next move <ArrowUpRight size={20} />
          </Link>
          <span className="cta-footnote">Your experience. Your pace. Your potential.</span>
        </section>
      </main>
      <footer className="landing-footer section-wrap">
        <div>
          <Logo />
          <p>
            AI resume & interview platform.
            <br />
            Built for the possibilities ahead.
          </p>
        </div>
        <div className="footer-links">
          <a href="#how-it-works">How it works</a>
          <a href="#faq">
            FAQs <ChevronDown size={13} />
          </a>
          <Link to="/login">
            Your workspace <ArrowRight size={14} />
          </Link>
        </div>
        <span className="footer-copyright">
          © {new Date().getFullYear()} INTERPREPAI
          <br />A little preparation goes a long way.
        </span>
      </footer>
    </div>
  )
}
