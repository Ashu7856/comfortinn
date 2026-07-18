require("dotenv").config();
const express = require("express");
const app = express();
const PORT = process.env.PORT || 8000;
const path = require("path");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");

// Middleware to parse JSON bodies
app.use(express.json());

// Serve static files from the 'public' directory
app.use(
  express.static(path.join(__dirname, "public"), {
    setHeaders: (res, path, stat) => {
      if (path.endsWith(".css")) {
        res.setHeader("Content-Type", "text/css");
      }
    },
  }),
);

// Connect to MongoDB (URI comes from environment variable, never hardcode credentials)
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Add it to your .env file or hosting provider's env vars.");
  process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI).catch((err) => {
  console.error("MongoDB connection error:", err.message);
});

// Define User Schema and Model
const User = mongoose.model("User", {
  username: String,
  password: String,
  name: String,
  email: String,
  googleId: String,
  authProvider: { type: String, default: "local" },
});

// Google Sign-In setup
const { OAuth2Client } = require("google-auth-library");
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

app.post("/auth/google", async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).send("Missing Google credential");
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).send("Google sign-in is not configured on the server");
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email, name } = payload;

    let user = await User.findOne({ googleId });
    if (!user) {
      // If someone already signed up with this email locally, link the account
      user = await User.findOne({ email });
      if (user) {
        user.googleId = googleId;
        user.authProvider = "google";
        await user.save();
      } else {
        user = new User({
          username: email,
          name,
          email,
          googleId,
          authProvider: "google",
        });
        await user.save();
      }
    }

    res.status(200).json({ message: "Google sign-in successful", name: user.name, email: user.email });
  } catch (err) {
    console.error("Google auth error:", err.message);
    res.status(401).send("Google sign-in failed");
  }
});

// Signup Route post req
app.post("/signup", async (req, res) => {
  try {
    const { username, password, name, email } = req.body;
    if (!username || !password) {
      return res.status(400).send("Username and password are required");
    }
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).send("Username already exists");
    }
    const newUser = new User({ username, password, name, email });
    await newUser.save();
    res.status(201).send("User signed up successfully!");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error signing up user");
  }
});

// Login Route post req
app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).send("Username and password are required");
    }
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(404).send("User not found");
    }
    if (user.password !== password) {
      return res.status(401).send("Incorrect password");
    }
    res.status(200).send("Login successful!");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error logging in user");
  }
});

// PG listings data
const pgAccommodations = [
  {
    id: 1,
    name: "Sai Comforts PG",
    type: "Boys",
    location: "Basavangudi",
    rent: 10000,
    imgurl:
      "https://res.cloudinary.com/stanza-living/image/upload/f_auto,q_auto,w_600/e_improve/e_sharpen:10/e_saturation:10/v1585641608/Website/CMS-Uploads/jngndizti95zwd5meio0.jpg",
    description: "A quiet PG close to BMSCE, popular with students who want a short commute.",
    amenities: ["Wifi", "Food (Veg)", "Laundry", "24/7 Water", "Power Backup"],
    reviews: [
      { user: "Ramesh K.", rating: 4, comment: "Good food and clean rooms, wifi is fast." },
      { user: "Suresh N.", rating: 5, comment: "Very close to college, warden is helpful." },
    ],
  },
  {
    id: 2,
    name: "Green Nest PG",
    type: "Girls",
    location: "Jayanagar",
    rent: 12000,
    imgurl:
      "https://res.cloudinary.com/stanza-living/image/upload/f_auto,q_auto,w_600/e_improve/e_sharpen:10/e_saturation:10/v1585230219/Website/CMS-Uploads/gg2kktgdcehsmf1rxoei.jpg",
    description: "Spacious rooms with attached bathrooms, close to Jayanagar 4th block market.",
    amenities: ["Wifi", "Food (Veg + Non-Veg)", "AC Rooms", "Housekeeping", "CCTV"],
    reviews: [
      { user: "Sanjana M.", rating: 4, comment: "AC rooms are great value, food could be better." },
      { user: "Divya R.", rating: 4, comment: "Safe area, good for working women." },
    ],
  },
  {
    id: 3,
    name: "Sunshine Residency",
    type: "Boys",
    location: "Banashankari",
    rent: 9000,
    imgurl:
      "https://res.cloudinary.com/stanza-living/image/upload/f_auto,q_auto,w_600/e_improve/e_sharpen:10/e_saturation:10/v1580447945/Website/CMS-Uploads/osin1be3lvn0cn7f5v5b.jpg",
    description: "Budget-friendly PG with basic amenities, good for students.",
    amenities: ["Wifi", "Food (Veg)", "Laundry", "Power Backup"],
    reviews: [
      { user: "Kiran Kumar T.", rating: 3, comment: "Decent for the price, food is average." },
    ],
  },
  {
    id: 4,
    name: "Shraddha Homes",
    type: "Girls",
    location: "Basavangudi",
    rent: 11000,
    imgurl:
      "https://res.cloudinary.com/stanza-living/image/upload/f_auto,q_auto,w_600/e_improve/e_sharpen:10/e_saturation:10/f_auto,q_auto/v1658229640/Website/CMS-Uploads/exhwckhh0zbangvdrrjl.jpg",
    description: "Family-run PG with home-style food and a friendly atmosphere.",
    amenities: ["Wifi", "Food (Veg)", "Laundry", "24/7 Water", "Study Table"],
    reviews: [
      { user: "Sneha P.", rating: 5, comment: "Feels like home, aunty's food is amazing." },
      { user: "Varsha J.", rating: 4, comment: "Good study environment, quiet at night." },
    ],
  },
  {
    id: 5,
    name: "Lakshmi Nivas PG",
    type: "Co-ed",
    location: "Banashankari",
    rent: 11000,
    imgurl:
      "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRl_CMC_lTIeD25vCuh7tqqRLWJFMYyLFuWDQ&usqp=CAU",
    description: "Well-maintained PG with modern amenities and easy metro access.",
    amenities: ["Wifi", "Food (Veg + Non-Veg)", "AC Rooms", "Gym Access", "CCTV"],
    reviews: [
      { user: "Rahul D.", rating: 4, comment: "Gym access is a nice bonus, rooms are clean." },
      { user: "Aishwarya K.", rating: 4, comment: "Comfortable stay, felt safe as a co-ed PG." },
    ],
  },
  {
    id: 6,
    name: "Kripal Homes PG",
    type: "Boys",
    location: "Jayanagar",
    rent: 11000,
    imgurl:
      "https://kripalhomes.com/wp-content/uploads/2023/02/WhatsApp-Image-2020-07-31-at-12.02.36-PM.jpeg",
    description: "Centrally located PG with easy access to public transport.",
    amenities: ["Wifi", "Food (Veg)", "Laundry", "Power Backup", "CCTV"],
    reviews: [
      { user: "Manoj N.", rating: 4, comment: "Great location, easy to commute anywhere." },
    ],
  },
  {
    id: 7,
    name: "Comfort Stay PG",
    type: "Co-ed",
    location: "Basavangudi",
    rent: 11000,
    imgurl:
      "https://imagecdn.99acres.com/media1/23569/2/471382128M-1707043145377.webp",
    description: "Modern PG with comfortable rooms and reliable amenities.",
    amenities: ["Wifi", "Food (Veg)", "24/7 Water", "Power Backup", "Study Table"],
    reviews: [
      { user: "Arjun S.", rating: 4, comment: "Solid choice, wifi never goes down." },
      { user: "Ritika M.", rating: 4, comment: "Nice mixed PG, common areas are well kept." },
    ],
  },
  {
    id: 8,
    name: "Palm Grove PG",
    type: "Girls",
    location: "JP Nagar",
    rent: 12500,
    imgurl:
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600",
    description: "Premium PG near JP Nagar metro station with modern interiors.",
    amenities: ["Wifi", "Food (Veg + Non-Veg)", "AC Rooms", "Gym Access", "Housekeeping", "CCTV"],
    reviews: [
      { user: "Nisha K.", rating: 5, comment: "Best PG I've stayed in, worth every rupee." },
      { user: "Sandhya R.", rating: 4, comment: "Metro connectivity is a huge plus." },
    ],
  },
  {
    id: 9,
    name: "Urban Nest PG",
    type: "Boys",
    location: "JP Nagar",
    rent: 10500,
    imgurl:
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=600",
    description: "Cozy PG for working professionals, walking distance to bus stop.",
    amenities: ["Wifi", "Food (Veg)", "Laundry", "24/7 Water"],
    reviews: [
      { user: "Prashant V.", rating: 4, comment: "Good for working professionals, peaceful." },
    ],
  },
  {
    id: 10,
    name: "Tech Park Residency",
    type: "Co-ed",
    location: "Koramangala",
    rent: 14000,
    imgurl:
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600",
    description: "Close to Koramangala's tech offices, great for IT professionals.",
    amenities: ["Wifi", "Food (Veg + Non-Veg)", "AC Rooms", "Gym Access", "Housekeeping", "CCTV", "Power Backup"],
    reviews: [
      { user: "Karthik B.", rating: 5, comment: "Perfect for office commute, rooms are spotless." },
      { user: "Ananya G.", rating: 4, comment: "Bit pricey but worth it for the location." },
    ],
  },
  {
    id: 11,
    name: "Blossom PG",
    type: "Girls",
    location: "Koramangala",
    rent: 13000,
    imgurl:
      "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=600",
    description: "Trendy PG in the heart of Koramangala, close to cafes and startups.",
    amenities: ["Wifi", "Food (Veg)", "AC Rooms", "Laundry", "CCTV"],
    reviews: [
      { user: "Rohini A.", rating: 4, comment: "Great vibe, close to everything in Koramangala." },
    ],
  },
];

// In-memory bookings store (resets on server restart)
const bookings = [];

app.get("/search", (req, res) => {
  const location = req.query.location || "";
  const type = req.query.type || "";

  let filteredResults = pgAccommodations.filter((accommodation) =>
    accommodation.location.toLowerCase().includes(location.toLowerCase()),
  );

  if (type) {
    filteredResults = filteredResults.filter(
      (accommodation) => accommodation.type === type,
    );
  }

  res.json(filteredResults);
});

// Get full details for a single PG (used by the detail page)
app.get("/pg/:id", (req, res) => {
  const pg = pgAccommodations.find((p) => p.id === parseInt(req.params.id));
  if (!pg) return res.status(404).send("PG not found");
  res.json(pg);
});

// Create a booking
app.post("/book", (req, res) => {
  const { pgId, name, phone, moveInDate } = req.body;
  if (!pgId || !name || !phone || !moveInDate) {
    return res.status(400).send("All fields are required");
  }
  const pg = pgAccommodations.find((p) => p.id === parseInt(pgId));
  if (!pg) return res.status(404).send("PG not found");

  const booking = {
    id: bookings.length + 1,
    pgId: pg.id,
    pgName: pg.name,
    name,
    phone,
    moveInDate,
    createdAt: new Date(),
  };
  bookings.push(booking);
  res.status(201).json(booking);
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
// index.js
