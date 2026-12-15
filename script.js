
// Fictional posts using locally stored photographs
const posts = [
    {
        user: "morning.notes",
        category: "Coffee",
        image: "coffee.jpg",
        alt: "Coffee photograph",
        caption: "A little moment of calm before the day begins.",
        likes: 1248
    },
    {
        user: "somewhere.away",
        category: "Travel",
        image: "travel.jpg",
        alt: "Travel photograph",
        caption: "Already thinking about the next trip.",
        likes: 3862
    },
    {
        user: "everyday.studio",
        category: "Fashion",
        image: "fashion.jpg",
        alt: "Fashion photograph",
        caption: "Keeping it simple today.",
        likes: 942
    },
    {
        user: "table.for.two",
        category: "Food",
        image: "food.jpg",
        alt: "Food photograph",
        caption: "Good food makes everything better.",
        likes: 2156
    },
    {
        user: "little.paws",
        category: "Pets",
        image: "cat.jpg",
        alt: "Cat photograph",
        caption: "Someone is having a very productive afternoon.",
        likes: 5621
    },
    {
        user: "digital.corner",
        category: "Technology",
        image: "tech.jpg",
        alt: "Technology photograph",
        caption: "A small update to the everyday setup.",
        likes: 1873
    }
];

const TIME_LIMIT = 120;
const BATCH_SIZE = 3;
const MINDFUL_LIMIT = 6;

const feed = document.getElementById("feed");
const startButton = document.getElementById("start");
const stopButton = document.getElementById("stop");
const modeButtons = document.querySelectorAll(".mode-button");

let mode = "engagement";
let running = false;
let elapsed = 0;
let loaded = 0;
let timerId = null;
let lastTick = 0;

let viewed = new Set();
let liked = new Set();

let viewObserver = null;
let loadObserver = null;

const results = {
    engagement: null,
    mindful: null
};

function modeName(value) {
    return value === "engagement"
        ? "Engagement Mode"
        : "Mindful Mode";
}

// Select an experimental condition
modeButtons.forEach(button => {
    button.addEventListener("click", () => {
        if (running) return;

        mode = button.dataset.mode;

        modeButtons.forEach(item => {
            item.classList.toggle("active", item === button);
        });

        document.getElementById("mode-label").textContent =
            modeName(mode);

        feed.innerHTML = `
            <div class="empty-state">
                <span class="large-symbol">∞</span>
                <h2>${modeName(mode)}</h2>
                <p>Press Start session when you are ready.</p>
            </div>
        `;

        document.getElementById("feed-status").textContent =
            "Waiting to start";
    });
});

// Update the live statistics
function updateDashboard() {
    const minutes = Math.floor(elapsed / 60);
    const seconds = Math.floor(elapsed % 60);

    document.getElementById("timer").textContent =
        String(minutes).padStart(2, "0") + ":" +
        String(seconds).padStart(2, "0");

    document.getElementById("view-count").textContent =
        viewed.size;

    document.getElementById("like-count").textContent =
        liked.size;

    document.getElementById("time-progress").value =
        elapsed;
}

// Create one post in the feed
function createPost(index) {
    const data = posts[index % posts.length];

    const post = document.createElement("article");
    post.className = "post";
    post.dataset.id = String(index);

    const popularity = mode === "engagement"
        ? `<span class="popularity">
               ${data.likes.toLocaleString()} simulated likes
           </span>`
        : "";

    post.innerHTML = `
        <div class="post-header">
            <div class="avatar">
                ${data.user.charAt(0).toUpperCase()}
            </div>
            <div>
                <div class="username">${data.user}</div>
                <div class="category">${data.category}</div>
            </div>
        </div>

        <img src="images/${data.image}"
             alt="${data.alt}" loading="lazy">

        <div class="post-body">
            <button class="like-button"
                    aria-label="Like post"
                    aria-pressed="false">♡</button>
            ${popularity}
            <p class="post-caption">${data.caption}</p>
        </div>
    `;

    const button = post.querySelector(".like-button");

    button.addEventListener("click", () => {
        if (!running) return;

        if (liked.has(index)) {
            liked.delete(index);
        } else {
            liked.add(index);
        }

        const selected = liked.has(index);

        button.classList.toggle("liked", selected);
        button.textContent = selected ? "♥" : "♡";
        button.setAttribute("aria-pressed", String(selected));
        button.setAttribute(
            "aria-label",
            selected ? "Unlike post" : "Like post"
        );

        const count = post.querySelector(".popularity");

        if (count) {
            count.textContent =
                (data.likes + (selected ? 1 : 0))
                .toLocaleString() + " simulated likes";
        }

        updateDashboard();
    });

    feed.appendChild(post);
    viewObserver.observe(post);
}

// Detect which posts enter the visible feed area
function setupObservers() {
    viewObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (running && entry.isIntersecting) {
                viewed.add(Number(entry.target.dataset.id));
            }
        });

        updateDashboard();
    }, {
        root: feed,
        threshold: 0.5
    });

    loadObserver = new IntersectionObserver(entries => {
        if (running &&
            entries.some(entry => entry.isIntersecting)) {
            loadMorePosts();
        }
    }, {
        root: feed,
        threshold: 0.1
    });
}

// Load another group of posts
function loadMorePosts() {
    if (!running) return;

    const oldMarker = document.getElementById("load-marker");

    if (oldMarker) {
        loadObserver.unobserve(oldMarker);
        oldMarker.remove();
    }

    let amount = BATCH_SIZE;

    if (mode === "mindful") {
        amount = Math.min(
            BATCH_SIZE,
            MINDFUL_LIMIT - loaded
        );
    }

    for (let i = 0; i < amount; i++) {
        createPost(loaded);
        loaded++;
    }

    if (mode === "mindful" && loaded >= MINDFUL_LIMIT) {
        const ending = document.createElement("div");
        ending.className = "feed-end";

        ending.innerHTML = `
            <h3>You're all caught up.</h3>
            <p>This is the end of your feed.</p>
            <button class="secondary">Finish session</button>
        `;

        ending.querySelector("button")
            .addEventListener("click", () => {
                endSession("Feed completed");
            });

        feed.appendChild(ending);
    } else {
        const marker = document.createElement("div");
        marker.id = "load-marker";
        marker.className = "feed-end";
        marker.textContent = "Loading more posts...";

        feed.appendChild(marker);
        loadObserver.observe(marker);
    }
}

// Count time only while the page is visible
function updateTime() {
    if (!running) return;

    const now = performance.now();

    if (!document.hidden) {
        elapsed += (now - lastTick) / 1000;
    }

    lastTick = now;

    if (elapsed >= TIME_LIMIT) {
        elapsed = TIME_LIMIT;
        updateDashboard();
        endSession("Time limit reached");
        return;
    }

    updateDashboard();
}

document.addEventListener("visibilitychange", () => {
    lastTick = performance.now();
});

// Start a new browsing session
function startSession() {
    if (running) return;

    elapsed = 0;
    loaded = 0;
    viewed = new Set();
    liked = new Set();

    feed.innerHTML = "";
    feed.scrollTop = 0;

    running = true;

    startButton.disabled = true;
    stopButton.disabled = false;

    modeButtons.forEach(button => {
        button.disabled = true;
    });

    document.getElementById("feed-status").textContent =
        "Session in progress";

    updateDashboard();
    setupObservers();
    loadMorePosts();

    lastTick = performance.now();
    timerId = setInterval(updateTime, 250);
}

// End the session and save its results
function endSession(reason) {
    if (!running) return;

    running = false;

    clearInterval(timerId);

    viewObserver.disconnect();
    loadObserver.disconnect();

    results[mode] = {
        time: Math.round(elapsed),
        posts: viewed.size,
        likes: liked.size
    };

    feed.querySelectorAll("button").forEach(button => {
        button.disabled = true;
    });

    const marker = document.getElementById("load-marker");

    if (marker) {
        marker.remove();
    }

    startButton.disabled = false;
    stopButton.disabled = true;

    modeButtons.forEach(button => {
        button.disabled = false;
    });

    document.getElementById("feed-status").textContent =
        reason + " — results saved";

    renderComparison();
}

// Draw comparison charts without external libraries
function renderComparison() {
    const container =
        document.getElementById("comparison-data");

    container.innerHTML = "";

    const engagement = results.engagement;
    const mindful = results.mindful;

    if (!engagement || !mindful) {
        const message = document.createElement("p");

        message.textContent =
            "One session completed. Try the other mode " +
            "to unlock the comparison.";

        container.appendChild(message);
        return;
    }

    const metrics = [
        { key: "time", label: "Time spent", unit: " seconds" },
        { key: "posts", label: "Posts viewed", unit: "" },
        { key: "likes", label: "Posts liked", unit: "" }
    ];

    metrics.forEach(metric => {
        const first = engagement[metric.key];
        const second = mindful[metric.key];

        const maximum = Math.max(first, second, 1);

        const row = document.createElement("div");
        row.className = "comparison-row";

        row.innerHTML = `
            <h3>${metric.label}</h3>

            <div class="bar-label">
                <span>Engagement Mode</span>
                <span>${first}${metric.unit}</span>
            </div>

            <div class="bar-track">
                <div class="bar-fill"
                     style="width:${first / maximum * 100}%">
                </div>
            </div>

            <div class="bar-label">
                <span>Mindful Mode</span>
                <span>${second}${metric.unit}</span>
            </div>

            <div class="bar-track">
                <div class="bar-fill mindful"
                     style="width:${second / maximum * 100}%">
                </div>
            </div>
        `;

        container.appendChild(row);
    });

    const reflection = document.createElement("p");
    reflection.className = "small-note";

    reflection.textContent =
        "These results compare your latest session in each mode. " +
        "They do not measure addiction. Browsing order, personal " +
        "interests and familiarity with the repeated content may " +
        "also influence the results.";

    container.appendChild(reflection);
}

// Connect the control buttons
startButton.addEventListener("click", startSession);

stopButton.addEventListener("click", () => {
    endSession("Session ended by user");
});

// Reset all experiment data
document.getElementById("reset")
    .addEventListener("click", () => {

        if (running) {
            endSession("Session reset");
        }

        results.engagement = null;
        results.mindful = null;

        elapsed = 0;
        loaded = 0;
        viewed.clear();
        liked.clear();

        updateDashboard();

        feed.innerHTML = `
            <div class="empty-state">
                <span class="large-symbol">∞</span>
                <h2>Ready to explore?</h2>
                <p>Start a new browsing session.</p>
            </div>
        `;

        document.getElementById("comparison-data")
            .innerHTML =
            '<p class="small-note">No completed sessions yet.</p>';

        document.getElementById("feed-status").textContent =
            "Waiting to start";
    });
