// ==========================================
// 1. CONFIGURATION, STATE & DOM SELECTORS
// ==========================================
const API_KEY      = "3fd2be6f0c70a2a598f084ddfb75487c";

// Mixed global discovery - REMOVED the vote_count threshold so Nollywood, K-Dramas, and Bollywood can render upfront
const BASE_DISCOVER = `https://api.themoviedb.org/3/discover/movie?api_key=${API_KEY}&include_adult=false`;
const DISCOVER_BASE = `${BASE_DISCOVER}&sort_by=popularity.desc`; 

// Multi-search capability to look up BOTH Movies and TV Series instantly across all global industries
const SEARCH_BASE   = `https://api.themoviedb.org/3/search/multi?api_key=${API_KEY}&include_adult=false&query=`;
const IMG_PATH     = "https://image.tmdb.org/t/p/w1280";
const PROFILE_PATH = "https://image.tmdb.org/t/p/w185"; 

// App State Architecture
let currentPage = 1;
let currentApiUrl = DISCOVER_BASE;
let isFetching = false;
let hasMoreMovies = true;
let totalRenderedMovies = 0; 
const MAX_MOVIES = 100;       // Hard cap at exactly 100 items

const form = document.getElementById("form");
const search = document.getElementById("search");
const searchResultsContainer = document.querySelector(".movies-grid");

const genreFilter = document.querySelector("select.genre");
const yearFilter = document.querySelector("select.year");

// Radio Filter Node Selectors
const filterRadios = document.querySelectorAll('.filter-radios input[type="radio"]');

// Dynamic DOM Node Generators for Layout Protection
let loadingIndicator = document.getElementById("netflix-loader");
if (!loadingIndicator) {
  loadingIndicator = document.createElement("div");
  loadingIndicator.id = "netflix-loader";
  loadingIndicator.innerHTML = `
    <div class="netflix-spinner"></div>
    <span class="netflix-text">LOADING...</span>
  `;
  searchResultsContainer.parentNode.appendChild(loadingIndicator);
}

// TMDb Official Genre ID Mapping Dictionary
const GENRE_ID_MAP = {
  "action": 28, "adventure": 12, "animation": 16, "comedy": 35, 
  "crime": 80, "documentary": 99, "drama": 18, "family": 10751, 
  "fantasy": 14, "history": 36, "horror": 27, "music": 10402, 
  "mystery": 9648, "romance": 10749, "scifi": 878, "thriller": 53, 
  "war": 10752, "western": 37
};

// Map Array for UI Text Display
const GENRE_NAME_MAP = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
  99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History",
  27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Sci-Fi",
  10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western"
};

// Inject specialized internal CSS styling safely
const styleSheet = document.createElement("style");
styleSheet.innerText = `
  #netflix-loader {
    display: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 30px 0;
    width: 100%;
    grid-column: 1 / -1;
  }
  .netflix-spinner {
    width: 45px;
    height: 45px;
    border: 4px solid rgba(229, 9, 20, 0.2);
    border-top-color: #e50914;
    border-radius: 50%;
    animation: netflixSpin 0.75s linear infinite;
  }
  .netflix-text {
    margin-top: 12px;
    color: #e50914;
    font-family: 'Orbitron', sans-serif;
    font-size: 13px;
    letter-spacing: 3px;
    font-weight: bold;
    animation: netflixPulse 1.5s ease-in-out infinite;
  }
  @keyframes netflixSpin { to { transform: rotate(360deg); } }
  @keyframes netflixPulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }

  /* Modal Wrapper Scroll Optimization */
  .spectacledcoder-pop-up {
    max-height: 90vh !important;
    overflow-y: auto !important;
    scrollbar-width: thin;
    scrollbar-color: rgba(225, 9, 20, 0.5) rgba(255, 255, 255, 0.03);
  }
  
  .spectacledcoder-pop-up-content {
    max-height: 100% !important;
    overflow-y: auto !important;
    padding-right: 5px;
  }

  .spectacledcoder-pop-up::-webkit-scrollbar,
  .spectacledcoder-pop-up-content::-webkit-scrollbar { 
    width: 6px; 
  }
  .spectacledcoder-pop-up::-webkit-scrollbar-track,
  .spectacledcoder-pop-up-content::-webkit-scrollbar-track { 
    background: rgba(255, 255, 255, 0.03); 
  }
  .spectacledcoder-pop-up::-webkit-scrollbar-thumb,
  .spectacledcoder-pop-up-content::-webkit-scrollbar-thumb { 
    background: rgba(229, 9, 20, 0.5); 
    border-radius: 4px; 
  }

  .video-preloader {
    position: absolute;
    inset: 0;
    background: #060913;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 5;
    transition: opacity 0.5s ease;
  }
  .video-loader-ring {
    width: 50px;
    height: 50px;
    border: 3px solid transparent;
    border-top-color: #e50914;
    border-bottom-color: #e50914;
    border-radius: 50%;
    animation: spinRing 1s cubic-bezier(0.5, 0, 0.5, 1) infinite;
  }
  @keyframes spinRing { to { transform: rotate(360deg); } }

  .cast-scroll-track {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    padding-bottom: 8px;
    margin-bottom: 20px;
  }
  .cast-scroll-track::-webkit-scrollbar { height: 5px; }
  .cast-scroll-track::-webkit-scrollbar-thumb { background: rgba(229, 9, 20, 0.4); border-radius: 10px; }
  .cast-card { flex: 0 0 75px; text-align: center; }
  .cast-img-circle { width: 65px; height: 65px; border-radius: 50%; object-fit: cover; border: 2px solid rgba(255,255,255,0.1); margin: 0 auto 5px; }
  .cast-name { font-size: 11px; color: #fff; font-weight: 500; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
  .cast-character { font-size: 10px; color: #94a3b8; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }

  .modal-episodes-track::-webkit-scrollbar { height: 6px; }
  .modal-episodes-track::-webkit-scrollbar-track { background: rgba(255, 255, 255, 0.03); border-radius: 10px; }
  .modal-episodes-track::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.15); border-radius: 10px; }
  .modal-episodes-track::-webkit-scrollbar-thumb:hover { background: #e50914; }

  .related-movies-scroll-track::-webkit-scrollbar { height: 5px; }
  .related-movies-scroll-track::-webkit-scrollbar-track { background: rgba(255, 255, 255, 0.03); border-radius: 10px; }
  .related-movies-scroll-track::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.15); border-radius: 10px; }
  .related-movies-scroll-track::-webkit-scrollbar-thumb:hover { background: #e50914; }
  .related-movie-card:hover img { transform: scale(1.05); }
`;
document.head.appendChild(styleSheet);

// ==========================================
// 2. CORE DATA FETCHING & SCROLL WATCHER ENGINE
// ==========================================

async function getMovies(url, appendMode = false) {
  if (isFetching || totalRenderedMovies >= MAX_MOVIES || (!hasMoreMovies && appendMode)) return;
  
  isFetching = true;
  loadingIndicator.style.display = "flex"; 

  try {
    const pagingSeparator = url.includes("?") ? "&" : "?";
    const targetUrl = `${url}${pagingSeparator}page=${currentPage}`;
    
    const res = await fetch(targetUrl);
    if (!res.ok) throw new Error(`HTTP network fault! Status code: ${res.status}`);
    
    const data = await res.json();

    if (!data.results || data.results.length === 0) {
      hasMoreMovies = false;
      if (!appendMode) {
        searchResultsContainer.innerHTML = `<p style="grid-column: 1/-1; text-align: center; font-family: 'Orbitron', sans-serif; padding: 40px 0; color: #94a3b8;">No records found matching these criteria.</p>`;
      }
      return;
    }

    let filteredResults = data.results.filter(item => item.media_type !== "person" && item.poster_path);

    if (filteredResults.length === 0 && !appendMode) {
      searchResultsContainer.innerHTML = `<p style="grid-column: 1/-1; text-align: center; font-family: 'Orbitron', sans-serif; padding: 40px 0; color: #94a3b8;">No matching media assets found.</p>`;
      return;
    }

    let moviesToRender = filteredResults;
    if (totalRenderedMovies + moviesToRender.length > MAX_MOVIES) {
      const remainingSlots = MAX_MOVIES - totalRenderedMovies;
      moviesToRender = moviesToRender.slice(0, remainingSlots);
      hasMoreMovies = false; 
    }

    renderMovieGrid(moviesToRender, appendMode);
    
    if (currentPage >= data.total_pages) {
      hasMoreMovies = false;
    }
  } catch (error) {
    console.error("Critical framework error fetching movies:", error);
  } finally {
    isFetching = false;
    loadingIndicator.style.display = "none";
  }
}

window.addEventListener("scroll", () => {
  if (totalRenderedMovies >= MAX_MOVIES || !hasMoreMovies) return;

  const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
  const totalScrollableDistance = scrollHeight - clientHeight;
  
  if (totalScrollableDistance <= 0) return;

  const currentScrollPercentage = (scrollTop / totalScrollableDistance) * 100;
  
  if (currentScrollPercentage >= 15) {
    if (!isFetching && hasMoreMovies) {
      currentPage++;
      getMovies(currentApiUrl, true);
    }
  }
});

// ==========================================
// 3. MAIN INTERFACE RENDERER
// ==========================================

function renderMovieGrid(movies, appendMode = false) {
  if (!appendMode) {
    searchResultsContainer.innerHTML = "";
    totalRenderedMovies = 0; 
  }

  movies.forEach((movie) => {
    if (!movie.poster_path) return;

    const displayTitle = movie.title || movie.name;
    const rawDate = movie.release_date || movie.first_air_date;
    
    const { id, poster_path, vote_average, genre_ids, media_type } = movie;

    const movieImage = IMG_PATH + poster_path;
    const releaseYear = rawDate ? rawDate.split('-')[0] : 'N/A';
    const formattedRating = vote_average ? vote_average.toFixed(1) : '0.0';
    
    let assignedType = media_type;
    if (!assignedType) {
      assignedType = "movie";
    }

    let movieGenres = assignedType === "tv" ? "TV Series" : "Movie";
    if (genre_ids && genre_ids.length > 0) {
      movieGenres = genre_ids.slice(0, 2).map(gid => GENRE_NAME_MAP[gid] || "").filter(Boolean).join('/');
    }

    const fakeViews = vote_average > 7 ? `${Math.floor(Math.random() * 40) + 40}k` : `${Math.floor(Math.random() * 30) + 5}k`;

    const cardElement = document.createElement("div");
    cardElement.className = "movie-card";

    cardElement.innerHTML = ` 
        <a href="javascript:void(0);">
            <div class="card-head">
                <img src="${movieImage}" alt="${displayTitle}" class="card-img">

                <div class="card-overlay">
                    <div class="eye-outline">
                        <ion-icon name="eye-outline"></ion-icon>
                        <span>${fakeViews}</span>
                    </div>

                    <div class="rating">
                        <ion-icon name="star-outline"></ion-icon>
                        <span>${formattedRating}</span>
                    </div>

                    <div class="play">
                        <ion-icon name="play-circle-outline"></ion-icon>
                    </div>
                </div>
            </div>

            <div id="card-body" class="card-body">
                <h3 class="card-title">${displayTitle}</h3>

                <div class="card-info">
                    <span id="genre" class="genre">${movieGenres}</span>
                    <span id="genre" class="year">${releaseYear}</span>
                </div>
            </div>
        </a>
    `;

    cardElement.addEventListener("click", () => openMovieModal(id, assignedType));
    searchResultsContainer.appendChild(cardElement);
    
    totalRenderedMovies++; 
  });
}

// ==========================================
// 4. AUTOMATIC API FILTER REBUILD SYSTEM
// ==========================================

function executeFilterSearch() {
  currentPage = 1;
  hasMoreMovies = true;
  totalRenderedMovies = 0;

  const genreValue = genreFilter ? genreFilter.value : "all genres";
  const yearValue = yearFilter ? yearFilter.value : "all years";
  const activeRadio = document.querySelector('.filter-radios input[type="radio"]:checked');
  
  let filterUrl = `${BASE_DISCOVER}`;
  const isDefaultDropdowns = (genreValue === "all genres" && yearValue === "all years");

  if (activeRadio && isDefaultDropdowns) {
    // FEATURED -> 100 Action Movies Alone
    if (activeRadio.id === "featured") {
      filterUrl += `&sort_by=popularity.desc&with_genres=28`;
    } 
    // POPULAR -> 100 Animation Movies Alone
    else if (activeRadio.id === "popular") {
      filterUrl += `&sort_by=popularity.desc&with_genres=16`;
    } 
    // NEWEST -> 100 Adventure Movies Alone starting from 2026 downwards
    else if (activeRadio.id === "newest") {
      filterUrl += `&sort_by=primary_release_date.desc&with_genres=12&primary_release_date.lte=2026-12-31`;
    }
  } else {
    // Manual Dropdown override system
    let activeSort = "popularity.desc";
    if (activeRadio) {
      if (activeRadio.id === "popular") activeSort = "vote_average.desc";
      else if (activeRadio.id === "newest") activeSort = "primary_release_date.desc";
    }
    
    filterUrl += `&sort_by=${activeSort}`;

    if (genreValue !== "all genres" && GENRE_ID_MAP[genreValue]) {
      filterUrl += `&with_genres=${GENRE_ID_MAP[genreValue]}`;
    }

    if (yearValue !== "all years") {
      if (yearValue.includes("-")) {
        const [startYear, endYear] = yearValue.split("-");
        filterUrl += `&primary_release_date.gte=${startYear}-01-01&primary_release_date.lte=${endYear}-12-31`;
      } else {
        filterUrl += `&primary_release_year=${yearValue}`;
      }
    }
  }

  currentApiUrl = filterUrl;
  getMovies(currentApiUrl, false);
}

if (genreFilter) genreFilter.addEventListener("change", executeFilterSearch);
if (yearFilter) yearFilter.addEventListener("change", executeFilterSearch);

if (filterRadios) {
  filterRadios.forEach(radio => {
    radio.addEventListener("change", executeFilterSearch);
  });
}


// ==========================================
// 5. INTERACTIVE MODAL COMPONENT
// ==========================================

async function openMovieModal(mediaId, type = "movie") {
  const modalPopUp = document.querySelector(".spectacledcoder-pop-up");
  const modalOverlay = document.querySelector(".spectacledcoder-overlay");
  const modalContent = document.querySelector(".spectacledcoder-pop-up-content");

  if (!modalPopUp || !modalContent) return;

  modalContent.innerHTML = `<p style="font-family:'Orbitron', sans-serif; text-align:center; color:#e50914;">Synchronizing Details...</p>`;
  
  modalPopUp.classList.add("active");
  if (modalOverlay) modalOverlay.classList.add("active");

  modalPopUp.scrollTop = 0;
  modalContent.scrollTop = 0;

  const pathSegment = type === "tv" ? "tv/" : "movie/";
  const baseFetchUrl = `https://api.themoviedb.org/3/${pathSegment}${mediaId}`;

  try {
    const [mediaRes, videoRes, creditsRes, recommendationsRes] = await Promise.all([
      fetch(`${baseFetchUrl}?api_key=${API_KEY}`),
      fetch(`${baseFetchUrl}/videos?api_key=${API_KEY}`),
      fetch(`${baseFetchUrl}/credits?api_key=${API_KEY}`),
      fetch(`https://api.themoviedb.org/3/${type === "tv" ? "tv" : "movie"}/${mediaId}/recommendations?api_key=${API_KEY}`)
    ]);

    const item = await mediaRes.json();
    const videoData = await videoRes.json();
    const creditsData = await creditsRes.json();
    const recommendationsData = await recommendationsRes.json();

    const displayTitle = item.title || item.name;
    const rawDate = item.release_date || item.first_air_date;
    const releaseYear = rawDate ? rawDate.split('-')[0] : 'N/A';
    const formattedRating = item.vote_average ? item.vote_average.toFixed(1) : '0.0';

    const trailer = videoData.results.find(vid => vid.site === 'YouTube' && (vid.type === 'Trailer' || vid.type === 'Teaser'));
    
    let mediaHeaderHtml = "";
    if (trailer) {
      mediaHeaderHtml = `
        <div class="modal-video-wrap" style="position:relative; width:100%; height:220px; margin-bottom:15px; border-radius:12px; overflow:hidden; background:#000;">
           <div class="video-preloader" id="trailer-spinner">
              <div class="video-loader-ring"></div>
              <p style="color:#fff; font-size:11px; font-family:'Orbitron', sans-serif; margin-top:8px; letter-spacing:1px;">BUFFERING TRAILER...</p>
           </div>
           <iframe id="trailer-iframe"
                   src="https://www.youtube.com/embed/${trailer.key}?autoplay=1&mute=1&modestbranding=1&rel=0&enablejsapi=1" 
                   style="width:100%; height:100%; border:none;" 
                   allow="autoplay; encrypted-media" 
                   allowfullscreen>
           </iframe>
        </div>`;
    } else {
      const backdropImage = item.backdrop_path ? (IMG_PATH + item.backdrop_path) : (IMG_PATH + item.poster_path);
      mediaHeaderHtml = `
        <div class="modal-banner-wrap" style="position:relative; height:200px; margin-bottom:15px; border-radius:12px; overflow:hidden;">
           <img src="${backdropImage}" style="width:100%; height:100%; object-fit:cover;">
           <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 40%, rgba(11,15,25,1));"></div>
        </div>`;
    }

    let castHtml = "";
    if (creditsData.cast && creditsData.cast.length > 0) {
      const topCast = creditsData.cast.slice(0, 10);
      let castCards = topCast.map(actor => {
        const imgUrl = actor.profile_path ? (PROFILE_PATH + actor.profile_path) : 'https://via.placeholder.com/185x278?text=No+Photo';
        return `
          <div class="cast-card">
            <img src="${imgUrl}" class="cast-img-circle" alt="${actor.name}">
            <div class="cast-name">${actor.name}</div>
            <div class="cast-character">${actor.character}</div>
          </div>
        `;
      }).join('');

      castHtml = `
        <h3 style="font-size:14px; color:#fff; font-family:'Orbitron', sans-serif; margin-bottom:8px; letter-spacing:0.5px;">Starring Cast</h3>
        <div class="cast-scroll-track">${castCards}</div>
      `;
    }

    let tvNavigationHtml = "";
    if (type === "tv" && item.seasons && item.seasons.length > 0) {
      const validSeasons = item.seasons.filter(s => s.season_number > 0);
      let seasonOptions = validSeasons.map(s => `<option value="${s.season_number}">${s.name}</option>`).join('');

      tvNavigationHtml = `
        <div id="tv-controls-wrapper" style="display:flex; flex-direction:column; gap:12px; margin:20px 0; background:rgba(255,255,255,0.03); padding:15px; border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-family:'Orbitron', sans-serif; font-size:13px; color:#fff; font-weight:bold; letter-spacing:0.5px;">EPISODES</span>
            <select id="modal-season-select" style="background:#0b0f19; color:#fff; border:1px solid rgba(255,255,255,0.2); padding:6px 28px 6px 12px; border-radius:6px; font-size:13px; font-family:sans-serif; outline:none; cursor:pointer; appearance:none; background-image:url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"12\" height=\"12\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"white\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polyline points=\"6 9 12 15 18 9\"></polyline></svg>'); background-repeat:no-repeat; background-position:calc(100% - 10px) center;">
              ${seasonOptions}
            </select>
          </div>
          <div id="modal-episodes-track" class="modal-episodes-track" style="display:flex; gap:10px; overflow-x:auto; padding:5px 0 10px 0; scrollbar-width:thin;"></div>
        </div>`;
    }

    let relatedMoviesHtml = "";
    if (recommendationsData.results && recommendationsData.results.length > 0) {
      const targetList = recommendationsData.results.filter(r => r.poster_path).slice(0, 8);
      
      if (targetList.length > 0) {
        let itemsCards = targetList.map(m => {
          const mTitle = m.title || m.name;
          const mImg = IMG_PATH + m.poster_path;
          return `
            <div class="related-movie-card" data-id="${m.id}" data-type="${type}" style="flex:0 0 120px; cursor:pointer; text-align:left;">
              <div style="width:100%; height:165px; border-radius:8px; overflow:hidden; margin-bottom:6px; background:#151f32; border:1px solid rgba(255,255,255,0.05);">
                <img src="${mImg}" alt="${mTitle}" style="width:100%; height:100%; object-fit:cover; transition:transform 0.3s ease;">
              </div>
              <div style="font-size:12px; color:#fff; font-weight:500; display:-webkit-box; -webkit-line-clamp:1; -webkit-box-orient:vertical; overflow:hidden; font-family:sans-serif;">${mTitle}</div>
            </div>
          `;
        }).join('');

        relatedMoviesHtml = `
          <div style="margin:25px 0 15px 0;">
            <h3 style="font-size:18px; color:#fff; font-family:'devil breeze', sans-serif; text-transform:uppercase; letter-spacing:1px; margin-bottom:12px;">More Movies</h3>
            <div class="related-movies-scroll-track" style="display:flex; gap:12px; overflow-x:auto; padding-bottom:8px; scrollbar-width:thin;">
              ${itemsCards}
            </div>
          </div>
        `;
      }
    }

    const durationMetric = item.runtime ? `${item.runtime} mins` : (item.number_of_seasons ? `${item.number_of_seasons} Season(s)` : "Runtime Unknown");
    const genresList = item.genres ? item.genres.map(g => g.name).join(', ') : 'N/A';
    
    const initialDownloadUrl = `https://dl.tokyvideo.com/search?query=${encodeURIComponent(displayTitle)}`;

    modalContent.innerHTML = `
      ${mediaHeaderHtml}
      <h2 style="font-family:'devil breeze', sans-serif; font-size:24px; margin-bottom:5px; color:#fff;">${displayTitle}</h2>
      <div style="display:flex; gap:15px; font-size:12px; color:#94a3b8; margin-bottom:12px; font-family:sans-serif;">
         <span>★ ${formattedRating}</span>
         <span>${releaseYear}</span>
         <span>${durationMetric}</span>
      </div>
      <p style="font-size:13px; color:#e7eaf3; line-height:1.6; margin-bottom:15px; font-family:sans-serif;">${item.overview ? item.overview : "No extended description catalogued."}</p>
      <p class="muted" style="margin-bottom:15px; font-size:12px; font-family:sans-serif;">Genres: <span style="color:#fff;">${genresList}</span></p>
      
      ${tvNavigationHtml}
      ${castHtml}
      ${relatedMoviesHtml}
      
      <div style="display:flex; gap:10px; margin-top:20px; padding-bottom: 10px;">
        <a id="modal-download-btn" href="${initialDownloadUrl}" target="_blank" class="spectacledcoder-cta" style="background:#23a6d5; display:flex; align-items:center; gap:5px; text-decoration:none;">
            <ion-icon name="download-outline" style="font-size:18px; color:#fff;"></ion-icon>
            <p id="download-btn-text" style="color:#fff; margin:0; font-weight:500;">Download Movie</p>
        </a>
        <button class="spectacledcoder-cta close-modal-action-btn" style="background:rgba(255,255,255,0.1); border:none; cursor:pointer;"><p style="color:#fff; margin:0;">Return</p></button>
      </div>
    `;

    modalContent.querySelector(".close-modal-action-btn").addEventListener("click", closeMovieModal);

    const elementsRelated = modalContent.querySelectorAll(".related-movie-card");
    elementsRelated.forEach(card => {
      card.addEventListener("click", () => {
        const targetId = card.getAttribute("data-id");
        const targetType = card.getAttribute("data-type");
        openMovieModal(targetId, targetType);
      });
    });

    if (type === "tv" && item.seasons && item.seasons.length > 0) {
      const seasonSelect = document.getElementById("modal-season-select");
      const episodesTrack = document.getElementById("modal-episodes-track");
      const downloadBtn = document.getElementById("modal-download-btn");
      const downloadBtnText = document.getElementById("download-btn-text");

      downloadBtnText.innerText = "Download Series";

      const loadSeasonEpisodes = async (seasonNum) => {
        try {
          const epRes = await fetch(`https://api.themoviedb.org/3/tv/${mediaId}/season/${seasonNum}?api_key=${API_KEY}`);
          
          if (!epRes.ok) {
            episodesTrack.innerHTML = `<p style="font-size:13px; color:#e50914; font-family:'Orbitron', sans-serif; font-weight:bold; letter-spacing:1px; width:100%; text-align:center; padding:10px 0;">COMING SOON!</p>`;
            downloadBtn.href = `https://dl.tokyvideo.com/search?query=${encodeURIComponent(displayTitle)}`;
            downloadBtnText.innerText = "Download Series";
            return;
          }

          const seasonData = await epRes.json();
          episodesTrack.innerHTML = ""; 
          
          if (seasonData.episodes && seasonData.episodes.length > 0) {
            seasonData.episodes.forEach((ep) => {
              const formattedEpNumber = String(ep.episode_number).padStart(2, '0');
              const epButton = document.createElement("button");
              epButton.innerText = formattedEpNumber;
              
              Object.assign(epButton.style, {
                background: "#151f32",
                color: "#fff",
                border: "none",
                padding: "8px 18px",
                borderRadius: "6px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "14px",
                minWidth: "52px",
                textAlign: "center",
                transition: "all 0.2s ease-in-out"
              });

              epButton.addEventListener("click", () => {
                Array.from(episodesTrack.children).forEach(b => b.style.background = "#151f32");
                epButton.style.background = "#e50914"; 

                const formattedSeasonStr = String(seasonNum).padStart(2, '0');
                const calculatedQuery = `${displayTitle} Season ${formattedSeasonStr} Episode ${formattedEpNumber}`;
                
                downloadBtn.href = `https://dl.tokyvideo.com/search?query=${encodeURIComponent(calculatedQuery)}`;
                downloadBtnText.innerText = `Download S${formattedSeasonStr}E${formattedEpNumber}`;
              });

              episodesTrack.appendChild(epButton);
            });

            if (episodesTrack.firstChild) episodesTrack.firstChild.click();
          } else {
            episodesTrack.innerHTML = `<p style="font-size:13px; color:#e50914; font-family:'Orbitron', sans-serif; font-weight:bold; letter-spacing:1px; width:100%; text-align:center; padding:10px 0;">COMING SOON!</p>`;
            downloadBtn.href = `https://dl.tokyvideo.com/search?query=${encodeURIComponent(displayTitle)}`;
            downloadBtnText.innerText = "Download Series";
          }
        } catch (err) {
          console.error("Error pulling unique season indices:", err);
          episodesTrack.innerHTML = `<p style="font-size:13px; color:#e50914; font-family:'Orbitron', sans-serif; font-weight:bold; letter-spacing:1px; width:100%; text-align:center; padding:10px 0;">COMING SOON!</p>`;
        }
      };

      seasonSelect.addEventListener("change", (e) => loadSeasonEpisodes(e.target.value));
      if (seasonSelect.value) loadSeasonEpisodes(seasonSelect.value);
    }

    const spinner = document.getElementById("trailer-spinner");
    if (spinner) {
      setTimeout(() => {
        spinner.style.opacity = "0";
        setTimeout(() => spinner.remove(), 500);
      }, 1500);
    }

  } catch (err) {
    console.error("Modal compilation context failure:", err);
    modalContent.innerHTML = `<p style="font-family:sans-serif; color:red;">Failed to resolve asset information summaries.</p>`;
  }
}

function closeMovieModal() {
  const modalPopUp = document.querySelector(".spectacledcoder-pop-up");
  const modalOverlay = document.querySelector(".spectacledcoder-overlay");
  const modalContent = document.querySelector(".spectacledcoder-pop-up-content");
  
  if (modalContent) modalContent.innerHTML = "";
  
  if (modalPopUp) modalPopUp.classList.remove("active");
  if (modalOverlay) modalOverlay.classList.remove("active");
}

const closeBtn = document.querySelector(".close-btn");
const modalOverlay = document.querySelector(".spectacledcoder-overlay");

if (closeBtn) closeBtn.addEventListener("click", closeMovieModal);
if (modalOverlay) modalOverlay.addEventListener("click", closeMovieModal);

// ==========================================
// 6. INPUT LISTENERS & MOUNT CONTROLLERS
// ==========================================

if (form) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const searchTerm = search.value.trim();

    currentPage = 1;
    hasMoreMovies = true;
    totalRenderedMovies = 0; 

    if (searchTerm && searchTerm !== "") {
      // Safely turn off category radio triggers during active raw text lookups
      if (filterRadios) {
        filterRadios.forEach(radio => radio.checked = false);
      }
      if (genreFilter) genreFilter.value = "all genres";
      if (yearFilter) yearFilter.value = "all years";

      currentApiUrl = SEARCH_BASE + encodeURIComponent(searchTerm);
      getMovies(currentApiUrl, false);
    } else {
      // Reset back to default if submit is clicked empty
      const featuredRadio = document.getElementById("featured");
      if (featuredRadio) featuredRadio.checked = true;
      executeFilterSearch();
    }
  });
}

// Initial application bootup sequence 
executeFilterSearch();
