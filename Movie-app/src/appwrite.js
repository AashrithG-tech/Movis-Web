import { Client, Databases, ID, Query } from "appwrite";

// Helper to clean environment values (remove spaces and quotes)
const cleanEnv = (v) => {
    if (typeof v !== "string") return v;
    const trimmed = v.trim();
    const m = trimmed.match(/^['"](.*)['"]$/);
    return m ? m[1] : trimmed;
};

// ---- ENV VARIABLES ----
const PROJECT_ID = cleanEnv(import.meta.env.VITE_APPWRITE_PROJECT_ID);
const DATABASE_ID = cleanEnv(import.meta.env.VITE_APPWRITE_DATABASE_ID);
const COLLECTION_ID = cleanEnv(import.meta.env.VITE_APPWRITE_COLLECTION_ID);
const ENDPOINT = cleanEnv(import.meta.env.VITE_APPWRITE_ENDPOINT) || "https://cloud.appwrite.io/v1";
const TMDB_KEY = cleanEnv(import.meta.env.VITE_TMDB_API_KEY);

// ---- INIT APPWRITE CLIENT ----
let database = null;

try {
    if (PROJECT_ID && ENDPOINT) {
        const client = new Client()
            .setEndpoint(ENDPOINT)
            .setProject(PROJECT_ID);

        database = new Databases(client);
    }
} catch (e) {
    console.warn("Appwrite initialization failed:", e);
}

/* -------------------------------------------------------
   UPDATE SEARCH COUNT (stored in Appwrite)
------------------------------------------------------- */
export const updateSearchCount = async (searchTerm, movie) => {
    if (!database || !DATABASE_ID || !COLLECTION_ID) return;

    try {
        // Check if search term already exists
        const result = await database.listDocuments(DATABASE_ID, COLLECTION_ID, [
            Query.equal("searchTerm", searchTerm),
        ]);

        if (result.documents.length > 0) {
            // Increase count if already exists
            const doc = result.documents[0];
            await database.updateDocument(DATABASE_ID, COLLECTION_ID, doc.$id, {
                count: doc.count + 1,
            });
        } else {
            // Create new record
            await database.createDocument(DATABASE_ID, COLLECTION_ID, ID.unique(), {
                searchTerm,
                count: 1,
                movie_id: movie.id,
                poster_url: `https://image.tmdb.org/t/p/w500${movie.poster_path}`,
                title: movie.title
            });
        }
    } catch (error) {
        console.warn("updateSearchCount error:", error);
    }
};

/* -------------------------------------------------------
   GET REAL TRENDING MOVIES (from TMDB API)
------------------------------------------------------- */
export const getTrendingMovies = async () => {
    if (!TMDB_KEY) {
        console.warn("TMDB KEY missing");
        return [];
    }

    try {
        const URL = `https://api.themoviedb.org/3/trending/movie/week?language=en-US&api_key=${TMDB_KEY}`;

        const response = await fetch(URL);
        if (!response.ok) throw new Error("Failed to fetch trending movies");

        const data = await response.json();

        // Normalize to match your UI
        return data.results.slice(0, 5).map((movie) => ({
            $id: movie.id, // for React key
            title: movie.title,
            poster_url: `https://image.tmdb.org/t/p/w500${movie.poster_path}`,
        }));
    } catch (error) {
        console.warn("getTrendingMovies error:", error);
        return [];
    }
};
