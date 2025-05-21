// const express = require('express');
// const cors = require('cors');
// const app = express();
// require('dotenv').config();
// const port = process.env.PORT || 3000;
// app.use(cors());
// app.use(express.json());

// const { MongoClient, ServerApiVersion } = require('mongodb');
// const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@paul56.15ncfnv.mongodb.net/?retryWrites=true&w=majority&appName=Paul56`;

// const client = new MongoClient(uri, {
//   serverApi: {
//     version: ServerApiVersion.v1,
//     strict: true,
//     deprecationErrors: true,
//   }
// });

// async function run() {
//   try {
 
//     await client.connect();

    
//     await client.db("admin").command({ ping: 1 });
//     console.log("Pinged your deployment. You successfully connected to MongoDB!");
//   } finally {

//   }
// }
// run().catch(console.dir);

// app.get('/', (req, res) => {
//   res.send("coffee is boiling..")
// })

// app.listen(port, (req, res) => {
//   console.log(`port no is ${port}`)
// })


// new set up code starts here // 
const express = require('express');
const cors = require('cors');
const app = express();
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb'); // Import ObjectId
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@paul56.15ncfnv.mongodb.net/?retryWrites=true&w=majority&appName=Paul56`;

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {
        await client.connect();

        // Declare your database and collections here
        const recipebookDatabase = client.db("recipebook"); // Your database name
        const recipesCollection = recipebookDatabase.collection("recipes");
        const usersCollection = recipebookDatabase.collection("users");

        // Ping the deployment to confirm connection
        await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");

        // --- API Endpoints ---

        // 1. Add a new recipe (POST /recipes)
        // Requirements: Image, Title, Ingredients, Instructions, Cuisine Type, Preparation Time, Categories, Like Count (initially 0) [cite: 43, 44, 45]
        // Also needs user information (e.g., email or uid of the user who added it)
        app.post('/recipes', async (req, res) => {
            const recipe = req.body;
            // Ensure likeCount is initialized to 0 if not provided by the frontend, or always set it.
            if (typeof recipe.likeCount === 'undefined') {
                recipe.likeCount = 0; // Initialize likeCount to 0 [cite: 45]
            }

            // Add a timestamp for creation (optional but good practice)
            recipe.createdAt = new Date();

            const result = await recipesCollection.insertOne(recipe);
            res.send(result);
        });

        // 2. Fetch all recipes (GET /recipes)
        // Requirements: Display all recipes added by all users in a grid layout [cite: 47]
        app.get('/recipes', async (req, res) => {
            const cursor = recipesCollection.find({});
            const recipes = await cursor.toArray();
            res.send(recipes);
        });

        // 3. Fetch Top 6 Recipes by Likes (GET /recipes/top)
        // Requirements: Display 6 recipes with the highest number of likes. Use MongoDB's sort and limit. [cite: 24, 27]
        app.get('/recipes/top', async (req, res) => {
            const topRecipes = await recipesCollection.find({})
                                                    .sort({ likeCount: -1 }) // Sort by likeCount in descending order
                                                    .limit(6) // Limit to 6 recipes [cite: 27]
                                                    .toArray();
            res.send(topRecipes);
        });

        // 4. Fetch a Single Recipe by ID (GET /recipes/:id)
        // This is often needed for the "View Details" page [cite: 26, 49]
        app.get('/recipes/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const recipe = await recipesCollection.findOne(query);
            if (recipe) {
                res.send(recipe);
            } else {
                res.status(404).send({ message: "Recipe not found" });
            }
        });


        // 5. Update a Recipe (PUT /recipes/:id)
        // Requirements: User can change recipe information and submit the form. [cite: 58]
        // This needs to be a private route on the frontend.
        app.put('/recipes/:id', async (req, res) => {
            const id = req.params.id;
            const updatedRecipe = req.body;
            const filter = { _id: new ObjectId(id) };
            const options = { upsert: false }; // Do not create a new document if it doesn't exist
            const updateDoc = {
                $set: {
                    image: updatedRecipe.image,
                    title: updatedRecipe.title,
                    ingredients: updatedRecipe.ingredients,
                    instructions: updatedRecipe.instructions,
                    cuisineType: updatedRecipe.cuisineType,
                    preparationTime: updatedRecipe.preparationTime,
                    categories: updatedRecipe.categories,
                    // Do NOT update likeCount here directly from the form,
                    // as it's handled by a separate like endpoint.
                    // If you send likeCount from frontend, make sure it's valid.
                },
            };
            const result = await recipesCollection.updateOne(filter, updateDoc, options);
            res.send(result);
        });

        // 6. Delete a Recipe (DELETE /recipes/:id)
        // Requirements: Clicking the delete button will remove the recipe both from UI and database. [cite: 57]
        // This needs to be a private route on the frontend.
        app.delete('/recipes/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await recipesCollection.deleteOne(query);
            res.send(result);
        });

        // 7. Manage Like Counts (PUT /recipes/:id/like)
        // Requirements: On the Details page, when the Like Button is clicked, the like count will increase. [cite: 60]
        // Users can like a recipe multiple times. But the user can't like his own added recipes. [cite: 62]
        app.put('/recipes/:id/like', async (req, res) => {
            const id = req.params.id;
            const { userEmail } = req.body; // Assuming you send the current user's email/ID with the like request
            const filter = { _id: new ObjectId(id) };

            const recipe = await recipesCollection.findOne(filter);

            if (!recipe) {
                return res.status(404).send({ message: "Recipe not found" });
            }

            // You'll need to store the `userEmail` (or `userId`) of the recipe creator
            // when the recipe is added. Let's assume you store it as `creatorEmail`.
            if (recipe.creatorEmail && recipe.creatorEmail === userEmail) {
                return res.status(403).send({ message: "You cannot like your own recipe." }); [cite, 62]
            }

            const updateDoc = {
                $inc: { likeCount: 1 } // Increment likeCount by 1 [cite: 60]
            };
            const result = await recipesCollection.updateOne(filter, updateDoc);
            res.send(result);
        });


        // --- End API Endpoints ---

    } finally {
        // The client.close() should typically not be called here in a server,
        // as you want the connection to remain open for subsequent requests.
        // client.close(); // Only call this if you are shutting down the server gracefully
    }
}
run().catch(console.dir);

app.get('/', (req, res) => {
    res.send("Recipe Book server is running...") // More descriptive message
})

app.listen(port, () => { // Changed (req, res) to empty parameters as they are not used here
    console.log(`Recipe Book server listening on port ${port}`)
})