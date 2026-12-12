import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Menu,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, emptyFilters } from "../api/client";
import { useSession } from "../auth/sessionContext";
import { EventCard } from "../events/EventCard";
import { categories, photo } from "../shared/media";
import { errorMessage, Notice, Skeleton, Wordmark } from "../shared/ui";

const marquee = [
  "MUSIC",
  "COMEDY",
  "CULTURE",
  "SPORTS",
  "WORKSHOPS",
  "EXPERIENCES",
];
const steps = [
  {
    title: "Discover it.",
    text: "Find something that fits your mood, your people, or a free Saturday.",
    icon: Compass,
    color: "lavender",
  },
  {
    title: "Book it.",
    text: "Pick your tickets and reserve your spot in a few taps.",
    icon: Ticket,
    color: "yellow",
  },
  {
    title: "Live it.",
    text: "Show up, get into it, and give the group chat something to talk about.",
    icon: Sparkles,
    color: "blue",
  },
];

export function LandingPage() {
  const [menu, setMenu] = useState(false);
  const { user } = useSession();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const featured = useQuery({
    queryKey: ["events", "featured"],
    queryFn: ({ signal }) => api.events(emptyFilters, 0, signal, undefined, 3),
  });
  const discover = user ? "/home" : "/register";
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="landing-header">
        <div className="wrap landing-nav">
          <Wordmark />
          <button
            className="icon-button mobile-menu"
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="landing-menu"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
          <div
            className={"nav-links " + (menu ? "is-open" : "")}
            id="landing-menu"
          >
            <nav aria-label="Main navigation">
              <a href="#discover" onClick={() => setMenu(false)}>
                Discover
              </a>
              <a href="#how" onClick={() => setMenu(false)}>
                How it works
              </a>
              <a href="#about" onClick={() => setMenu(false)}>
                About
              </a>
            </nav>
            <div className="nav-actions">
              {user ? (
                <Link className="button primary small" to="/home">
                  My VYBE <ArrowUpRight size={16} />
                </Link>
              ) : (
                <>
                  <Link className="nav-login" to="/login">
                    Log in
                  </Link>
                  <Link className="button primary small" to="/register">
                    Sign up <ArrowUpRight size={15} />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="hero wrap" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span aria-hidden="true">✦</span> YOUR NEXT GREAT MEMORY STARTS
              HERE
            </p>
            <h1 id="hero-title">
              Less scrolling.
              <br />
              <em>More living.</em>
            </h1>
            <p className="hero-description">
              From front-row moments to unexpected adventures. Discover
              experiences that match your energy.
            </p>
            <div className="hero-actions">
              <Link className="button primary" to={discover}>
                Find your VYBE <ArrowUpRight size={19} />
              </Link>
              <a className="button outline" href="#discover">
                Explore experiences <ArrowDown size={17} />
              </a>
            </div>
          </div>
          <div className="hero-art" aria-label="Scenes from live events">
            <div className="shape shape-violet" aria-hidden="true" />
            <div className="shape shape-blue" aria-hidden="true" />
            <div className="shape shape-yellow" aria-hidden="true" />
            <img
              className="hero-photo hero-large"
              src={photo("crowd")}
              alt="A festival crowd raising their arms toward the stage"
              fetchPriority="high"
            />
            <img
              className="hero-photo hero-small"
              src={photo("concert")}
              alt="A live musician in the spotlight"
              fetchPriority="high"
            />
            <img
              className="hero-photo hero-tiny"
              src={photo("festival")}
              alt="A music festival lit up at night"
            />
            <span className="hero-star" aria-hidden="true">
              ✳
            </span>
            <span className="hero-spark" aria-hidden="true">
              ✦
            </span>
            <svg
              className="hero-doodle"
              viewBox="0 0 140 65"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 53C40 50 49 1 32 7 11 14 31 63 62 53 89 45 108 4 89 10 71 17 77 57 105 52 119 49 128 42 138 35"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </section>
        <div
          className="marquee"
          aria-label="Music, comedy, culture, sports, workshops and experiences"
        >
          <div className="marquee-track" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div className="marquee-set" key={i}>
                {marquee.map((item) => (
                  <span key={item}>
                    {item}
                    <b>✳</b>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <section className="wrap section" id="discover">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                <span aria-hidden="true">✦</span> EXPLORE BY INTEREST
              </p>
              <h2>What’s your kind of fun?</h2>
            </div>
            <ArrowDownRight className="section-arrow" aria-hidden="true" />
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <Link
                className={"category tone-" + category.color}
                key={category.filter}
                to={
                  user
                    ? "/home?category=" + encodeURIComponent(category.filter)
                    : "/register?category=" +
                      encodeURIComponent(category.filter)
                }
              >
                <img
                  src={photo(category.image)}
                  alt={category.alt}
                  loading="lazy"
                />
                <span>{category.name}</span>
                <ArrowUpRight size={19} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
        <section className="featured section" aria-labelledby="featured-title">
          <div className="wrap">
            <div className="section-heading">
              <div>
                <p className="eyebrow">
                  <span aria-hidden="true">✦</span> COMING UP
                </p>
                <h2 id="featured-title">Your weekend just got interesting.</h2>
              </div>
              <Link to={discover} className="button outline">
                See all experiences <ArrowRight size={17} />
              </Link>
            </div>
            {featured.isPending ? (
              <Skeleton />
            ) : featured.isError ? (
              <Notice retry={() => void featured.refetch()}>
                {errorMessage(featured.error)}
              </Notice>
            ) : featured.data.length ? (
              <div className="event-grid">
                {featured.data.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            ) : (
              <div className="featured-empty">
                <Sparkles aria-hidden="true" />
                <p>There are no upcoming experiences yet. Check back soon.</p>
              </div>
            )}
          </div>
        </section>
        <section className="wrap section" id="how">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                <span aria-hidden="true">✦</span> FROM IDEA TO OUT THE DOOR
              </p>
              <h2>How it works</h2>
            </div>
          </div>
          <div className="steps">
            {steps.map(({ title, text, icon: Icon, color }, i) => (
              <article key={title}>
                <span className={"step-icon tone-" + color}>
                  <Icon aria-hidden="true" size={32} />
                </span>
                <h3>
                  <span>0{i + 1}.</span> {title}
                </h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="wrap final-cta" id="about">
          <div className="cta-block">
            <span className="cta-star" aria-hidden="true">
              ✳
            </span>
            <div>
              <p className="eyebrow">FIND YOUR CROWD. FEEL THE VYBE.</p>
              <h2>The best stories don’t happen on your couch.</h2>
            </div>
            <Link className="button dark" to={discover}>
              {user ? "Discover events" : "Join VYBE"}{" "}
              <ArrowUpRight size={20} />
            </Link>
          </div>
        </section>
      </main>
      <footer className="footer">
        <div className="wrap footer-inner">
          <div>
            <Wordmark />
            <p>Find your crowd. Feel the VYBE.</p>
          </div>
          <nav aria-label="Footer navigation">
            <a href="#discover">Discover</a>
            <a href="#how">How it works</a>
            <a href="#about">About</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
