import { useEffect, useState } from 'react'
import Search from './components/Search.jsx'
import Spinner from './components/Spinner.jsx'
import MovieCard from './components/MovieCard.jsx'
import { useDebounce } from 'react-use'
import { getTrendingMovies, updateSearchCount } from './appwrite.js'

const API_BASE_URL = "https://api.themoviedb.org/3";

// ✔ Correct v3 TMDB key (coming from .env)
const API_KEY = import.meta.env.VITE_TMDB_API_KEY;

const App = () => {
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    const [movieList, setMovieList] = useState([]);
    const [errorMessage, setErrorMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const [trendingMovies, setTrendingMovies] = useState([]);

    // Debounce user typing
    useDebounce(() => setDebouncedSearchTerm(searchTerm), 500, [searchTerm]);

    const fetchMovies = async (query = '') => {
        setIsLoading(true);
        setErrorMessage('');

        try {
            if (!API_KEY) {
                setErrorMessage('TMDB API key missing in .env.local');
                return;
            }

            const baseParams = "language=en-US&page=1&include_adult=false";

            // ✔ Correct TMDB v3 URL — using api_key=, not Bearer token
            const endpoint = query
                ? `${API_BASE_URL}/search/movie?${baseParams}&query=${encodeURIComponent(query)}&api_key=${API_KEY}`
                : `${API_BASE_URL}/discover/movie?${baseParams}&sort_by=popularity.desc&api_key=${API_KEY}`;

            const response = await fetch(endpoint);

            if (!response.ok) throw new Error("Failed to fetch movies");

            const data = await response.json();
            const results = Array.isArray(data.results) ? data.results : [];

            if (query && results.length === 0) {
                setMovieList([]);
                setErrorMessage("No results found.");
                return;
            }

            setMovieList(results);

            // Store search analytics in Appwrite
            if (query && results.length > 0) {
                try {
                    await updateSearchCount(query, results[0]);
                } catch (e) {
                    console.warn("Failed to update search count", e);
                }
            }
        } catch (err) {
            console.error("Error fetching movies:", err);
            setErrorMessage("Error fetching movies. Try again later.");
        } finally {
            setIsLoading(false);
        }
    };

    const loadTrendingMovies = async () => {
        try {
            const movies = await getTrendingMovies();
            setTrendingMovies(Array.isArray(movies) ? movies : []);
        } catch (err) {
            console.error("Error fetching trending movies:", err);
        }
    };

    useEffect(() => {
        fetchMovies(debouncedSearchTerm);
    }, [debouncedSearchTerm]);

    useEffect(() => {
        loadTrendingMovies();
    }, []);

    return (
        <main>
            <div className="pattern" />

            <div className="wrapper">
                <header>
                    <img src="/hero.png" alt="Hero Banner" />
                    <h1>
                        Find <span className="text-gradient">Movies</span> You'll Enjoy Without the Hassle
                    </h1>

                    <Search searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
                </header>

                {trendingMovies.length > 0 && (
                    <section className="trending">
                        <h2>Trending Movies</h2>

                        <ul>
                            {trendingMovies.map((movie, index) => (
                                <li key={movie.$id}>
                                    <p>{index + 1}</p>
                                    <img src={movie.poster_url} alt={movie.title} />
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <section className="all-movies">
                    <h2>All Movies</h2>

                    {isLoading ? (
                        <Spinner />
                    ) : errorMessage ? (
                        <p className="text-red-500">{errorMessage}</p>
                    ) : (
                        <ul>
                            {movieList.map((movie) => (
                                <MovieCard key={movie.id} movie={movie} />
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </main>
    );
};

export default App;
