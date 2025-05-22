// 3rd code for fixing my recipe //
const express = require('express');
const cors = require('cors');
console.log("SERVER STARTUP: Index.js version 5.0 is now running!");
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb'); // Ensure ObjectId is destructured here

const app = express();
const port = process.env.PORT || 3000;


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

        //  database names and collections names //
        const recipebookDatabase = client.db("recipebook");
        const recipesCollection = recipebookDatabase.collection("recipes");
        const usersCollection = recipebookDatabase.collection("users"); // Not currently used, but good to have.


        await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");

        // --- API Endpoints (ORDER MATTERS!) ---

        // 1. Add a new recipe (POST /recipes)
        app.post('/recipes', async (req, res) => {
            try {
                const recipe = req.body;
                if (typeof recipe.likeCount === 'undefined') {
                    recipe.likeCount = 0;
                }
                recipe.createdAt = new Date();
                const result = await recipesCollection.insertOne(recipe);
                res.send(result);
            } catch (error) {
                console.error("Error adding new recipe:", error);
                res.status(500).send({ message: "Failed to add recipe." });
            }
        });

        // 2. Fetch all recipes (GET /recipes)
        app.get('/recipes', async (req, res) => {
            try {
                const cursor = recipesCollection.find({});
                const recipes = await cursor.toArray();
                res.send(recipes);
            } catch (error) {
                console.error("Error fetching all recipes:", error);
                res.status(500).send({ message: "Failed to fetch recipes." });
            }
        });

        // 3. Fetch Top 6 Recipes by Likes (GET /recipes/top)
        app.get('/recipes/top', async (req, res) => {
            try {
                const topRecipes = await recipesCollection.find({})
                    .sort({ likeCount: -1 })
                    .limit(6)
                    .toArray();
                res.send(topRecipes);
            } catch (error) {
                console.error("Error fetching top recipes:", error);
                res.status(500).send({ message: "Failed to fetch top recipes." });
            }
        });

        // NEW ORDER: 4. Fetch Recipes by User (GET /recipes/user) - MUST be before /recipes/:id
        app.get('/recipes/user', async (req, res) => {
            console.log("DEBUG: Entered /recipes/user endpoint. Query email:", req.query.email);
            const creatorEmail = req.query.email; // Get email from query parameter
            if (!creatorEmail) {
                return res.status(400).send({ message: "Creator email is required to fetch user's recipes." });
            }
            const query = { creatorEmail: creatorEmail };
            try {
                const cursor = recipesCollection.find(query);
                const userRecipes = await cursor.toArray();
                res.send(userRecipes);
            } catch (error) {
                console.error("Error fetching user recipes:", error);
                res.status(500).send({ message: "Failed to fetch user recipes due to a database error." });
            }
        });

        // NEW ORDER: 5. Fetch a Single Recipe by ID (GET /recipes/:id) - This is where your line 240 is/was
        // This must come AFTER /recipes/user because 'user' would otherwise be interpreted as an ID
        app.get('/recipes/:id', async (req, res) => {
            const id = req.params.id;
            // Add a check to ensure 'id' is a valid ObjectId format before trying to create ObjectId
            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid recipe ID format." });
            }
            const query = { _id: new ObjectId(id) };
            try {
                const recipe = await recipesCollection.findOne(query);
                if (recipe) {
                    res.send(recipe);
                } else {
                    res.status(404).send({ message: "Recipe not found" });
                }
            } catch (error) {
                console.error("Error fetching single recipe by ID:", error);
                res.status(500).send({ message: "Failed to fetch recipe by ID due to a database error." });
            }
        });

        // 6. Update a Recipe (PUT /recipes/:id)
        app.put('/recipes/:id', async (req, res) => {
            const id = req.params.id;
            const updatedRecipe = req.body;
            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid recipe ID format for update." });
            }
            const filter = { _id: new ObjectId(id) };
            const options = { upsert: false };
            const updateDoc = {
                $set: {
                    image: updatedRecipe.image,
                    title: updatedRecipe.title,
                    ingredients: updatedRecipe.ingredients,
                    instructions: updatedRecipe.instructions,
                    cuisineType: updatedRecipe.cuisineType,
                    preparationTime: updatedRecipe.preparationTime,
                },
            };
            try {
                const result = await recipesCollection.updateOne(filter, updateDoc, options);
                res.send(result);
            } catch (error) {
                console.error("Error updating recipe:", error);
                res.status(500).send({ message: "Failed to update recipe." });
            }
        });

        // 7. Delete a Recipe (DELETE /recipes/:id)
        app.delete('/recipes/:id', async (req, res) => {
            const id = req.params.id;
            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid recipe ID format for deletion." });
            }
            const query = { _id: new ObjectId(id) };
            try {
                const result = await recipesCollection.deleteOne(query);
                res.send(result);
            } catch (error) {
                console.error("Error deleting recipe:", error);
                res.status(500).send({ message: "Failed to delete recipe." });
            }
        });

        // 8. Manage Like Counts (PUT /recipes/:id/like)
        app.put('/recipes/:id/like', async (req, res) => {
            const id = req.params.id;
            const { userEmail } = req.body;
            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid recipe ID format for liking." });
            }
            const filter = { _id: new ObjectId(id) };

            try {
                const recipe = await recipesCollection.findOne(filter);

                if (!recipe) {
                    return res.status(404).send({ message: "Recipe not found" });
                }

                if (recipe.creatorEmail && recipe.creatorEmail === userEmail) {
                    return res.status(403).send({ message: "You cannot like your own recipe." });
                }

                const updateDoc = {
                    $inc: { likeCount: 1 }
                };
                const result = await recipesCollection.updateOne(filter, updateDoc);
                res.send(result);
            } catch (error) {
                console.error("Error managing like count:", error);
                res.status(500).send({ message: "Failed to manage like count." });
            }
        });


        // --- End API Endpoints ---

    } finally {
        // client.close(); // Keep this commented out for a running server
    }
}
run().catch(console.dir);

app.get('/', (req, res) => {
    res.send("Recipe Book server is running...")
})

app.listen(port, () => {
    console.log(`Recipe Book server listening on port ${port}`)
})

















// 1st working code //
// const express = require('express');
// const cors = require('cors');
// const app = express();
// require('dotenv').config();
// const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb'); 
// const port = process.env.PORT || 3000;


// app.use(cors());
// app.use(express.json());

// const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@paul56.15ncfnv.mongodb.net/?retryWrites=true&w=majority&appName=Paul56`;

// const client = new MongoClient(uri, {
//     serverApi: {
//         version: ServerApiVersion.v1,
//         strict: true,
//         deprecationErrors: true,
//     }
// });

// async function run() {
//     try {
//         await client.connect();

//         //  database names and collections names //
//         const recipebookDatabase = client.db("recipebook"); 
//         const recipesCollection = recipebookDatabase.collection("recipes");
//         const usersCollection = recipebookDatabase.collection("users");

        
//         await client.db("admin").command({ ping: 1 });
//         console.log("Pinged your deployment. You successfully connected to MongoDB!");

//         // --- API Endpoints ---

//         // 1. Add a new recipe (POST /recipes)
//         // Requirements: Image, Title, Ingredients, Instructions, Cuisine Type, Preparation Time, Categories, Like Count (initially 0) [cite: 43, 44, 45]
//         // Also needs user information (e.g., email or uid of the user who added it)
//         app.post('/recipes', async (req, res) => {
//             const recipe = req.body;
//             // Ensure likeCount is initialized to 0 if not provided by the frontend, or always set it.
//             if (typeof recipe.likeCount === 'undefined') {
//                 recipe.likeCount = 0; // Initialize likeCount to 0 [cite: 45]
//             }

//             // Add a timestamp for creation (optional but good practice)
//             recipe.createdAt = new Date();

//             const result = await recipesCollection.insertOne(recipe);
//             res.send(result);
//         });

//         // 2. Fetch all recipes (GET /recipes)
//         // Requirements: Display all recipes added by all users in a grid layout [cite: 47]
//         app.get('/recipes', async (req, res) => {
//             const cursor = recipesCollection.find({});
//             const recipes = await cursor.toArray();
//             res.send(recipes);
//         });

//         // 3. Fetch Top 6 Recipes by Likes (GET /recipes/top)
//         // Requirements: Display 6 recipes with the highest number of likes. Use MongoDB's sort and limit. [cite: 24, 27]
//         app.get('/recipes/top', async (req, res) => {
//             const topRecipes = await recipesCollection.find({})
//                                                     .sort({ likeCount: -1 }) // Sort by likeCount in descending order
//                                                     .limit(6) // Limit to 6 recipes [cite: 27]
//                                                     .toArray();
//             res.send(topRecipes);
//         });

//         // 4. Fetch a Single Recipe by ID (GET /recipes/:id)
//         // This is often needed for the "View Details" page [cite: 26, 49]
//         app.get('/recipes/:id', async (req, res) => {
//             const id = req.params.id;
//             const query = { _id: new ObjectId(id) };
//             const recipe = await recipesCollection.findOne(query);
//             if (recipe) {
//                 res.send(recipe);
//             } else {
//                 res.status(404).send({ message: "Recipe not found" });
//             }
//         });


//         // 5. Update a Recipe (PUT /recipes/:id)
//         // Requirements: User can change recipe information and submit the form. [cite: 58]
//         // This needs to be a private route on the frontend.
//         app.put('/recipes/:id', async (req, res) => {
//             const id = req.params.id;
//             const updatedRecipe = req.body;
//             const filter = { _id: new ObjectId(id) };
//             const options = { upsert: false }; // Do not create a new document if it doesn't exist
//             const updateDoc = {
//                 $set: {
//                     image: updatedRecipe.image,
//                     title: updatedRecipe.title,
//                     ingredients: updatedRecipe.ingredients,
//                     instructions: updatedRecipe.instructions,
//                     cuisineType: updatedRecipe.cuisineType,
//                     preparationTime: updatedRecipe.preparationTime,
//                     categories: updatedRecipe.categories,
//                     // Do NOT update likeCount here directly from the form,
//                     // as it's handled by a separate like endpoint.
//                     // If you send likeCount from frontend, make sure it's valid. 
//                 },
//             };
//             const result = await recipesCollection.updateOne(filter, updateDoc, options);
//             res.send(result);
//         });

//         // 6. Delete a Recipe (DELETE /recipes/:id)
//         // Requirements: Clicking the delete button will remove the recipe both from UI and database. [cite: 57]
//         // This needs to be a private route on the frontend.
//         app.delete('/recipes/:id', async (req, res) => {
//             const id = req.params.id;
//             const query = { _id: new ObjectId(id) };
//             const result = await recipesCollection.deleteOne(query);
//             res.send(result);
//         });

//         // 7. Manage Like Counts (PUT /recipes/:id/like)
//         // Requirements: On the Details page, when the Like Button is clicked, the like count will increase. [cite: 60]
//         // Users can like a recipe multiple times. But the user can't like his own added recipes. [cite: 62]
//         app.put('/recipes/:id/like', async (req, res) => {
//             const id = req.params.id;
//             const { userEmail } = req.body; // Assuming you send the current user's email/ID with the like request
//             const filter = { _id: new ObjectId(id) };

//             const recipe = await recipesCollection.findOne(filter);

//             if (!recipe) {
//                 return res.status(404).send({ message: "Recipe not found" });
//             }

//             // You'll need to store the `userEmail` (or `userId`) of the recipe creator
//             // when the recipe is added. Let's assume you store it as `creatorEmail`.
//             if (recipe.creatorEmail && recipe.creatorEmail === userEmail) {
//                 return res.status(403).send({ message: "You cannot like your own recipe." }); [cite, 62]
//             }

//             const updateDoc = {
//                 $inc: { likeCount: 1 } // Increment likeCount by 1 [cite: 60]
//             };
//             const result = await recipesCollection.updateOne(filter, updateDoc);
//             res.send(result);
//         });


//         // --- End API Endpoints ---

//     } finally {
//         // The client.close() should typically not be called here in a server,
//         // as you want the connection to remain open for subsequent requests.
//         // client.close(); // Only call this if you are shutting down the server gracefully
//     }
// }
// run().catch(console.dir);

// app.get('/', (req, res) => {
//     res.send("Recipe Book server is running...") // More descriptive message
// })

// app.listen(port, () => { // Changed (req, res) to empty parameters as they are not used here
//     console.log(`Recipe Book server listening on port ${port}`)
// })




/* New code index for my recipe page */

// const express = require('express');
// const cors = require('cors');
// console.log("SERVER STARTUP: Index.js version 5.0 is now running!"); // ADD THIS LINE
// const app = express();
// require('dotenv').config();
// const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
// const port = process.env.PORT || 3000;


// app.use(cors());
// app.use(express.json());

// const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@paul56.15ncfnv.mongodb.net/?retryWrites=true&w=majority&appName=Paul56`;

// const client = new MongoClient(uri, {
//     serverApi: {
//         version: ServerApiVersion.v1,
//         strict: true,
//         deprecationErrors: true,
//     }
// });

// async function run() {
//     try {
//         await client.connect();

//         //  database names and collections names //
//         const recipebookDatabase = client.db("recipebook");
//         const recipesCollection = recipebookDatabase.collection("recipes");
//         const usersCollection = recipebookDatabase.collection("users"); // Not currently used, but good to have.


//         await client.db("admin").command({ ping: 1 });
//         console.log("Pinged your deployment. You successfully connected to MongoDB!");

//         // --- API Endpoints ---

//         // 1. Add a new recipe (POST /recipes)
//         app.post('/recipes', async (req, res) => {
//             const recipe = req.body;
//             if (typeof recipe.likeCount === 'undefined') {
//                 recipe.likeCount = 0;
//             }
//             recipe.createdAt = new Date();
//             // IMPORTANT: Ensure creatorEmail (or creatorId) is included in the 'recipe' object from the frontend
//             const result = await recipesCollection.insertOne(recipe);
//             res.send(result);
//         });

//         // 2. Fetch all recipes (GET /recipes)
//         app.get('/recipes', async (req, res) => {
//             const cursor = recipesCollection.find({});
//             const recipes = await cursor.toArray();
//             res.send(recipes);
//         });

//         // 3. Fetch Top 6 Recipes by Likes (GET /recipes/top)
//         app.get('/recipes/top', async (req, res) => {
//             const topRecipes = await recipesCollection.find({})
//                 .sort({ likeCount: -1 })
//                 .limit(6)
//                 .toArray();
//             res.send(topRecipes);
//         });

//         // 4. Fetch a Single Recipe by ID (GET /recipes/:id)
//         app.get('/recipes/:id', async (req, res) => {
//             const id = req.params.id;
//             const query = { _id: new ObjectId(id) };
//             const recipe = await recipesCollection.findOne(query);
//             if (recipe) {
//                 res.send(recipe);
//             } else {
//                 res.status(404).send({ message: "Recipe not found" });
//             }
//         });

//         // NEW: 5. Fetch Recipes by User (GET /recipes/my OR GET /recipes?creatorEmail=...)
//         // We'll use a query parameter for flexibility.
//         app.get('/recipes/user', async (req, res) => {
//             console.log("DEBUG: Entered /recipes/user endpoint. Query email:", req.query.email);
//             const creatorEmail = req.query.email; // Get email from query parameter
//             if (!creatorEmail) {
//                 return res.status(400).send({ message: "Creator email is required to fetch user's recipes." });
//             }
//             const query = { creatorEmail: creatorEmail };
//             const cursor = recipesCollection.find(query);
//             const userRecipes = await cursor.toArray();
//             res.send(userRecipes);
//         });


//         // 6. Update a Recipe (PUT /recipes/:id) - ALREADY IMPLEMENTED
//         app.put('/recipes/:id', async (req, res) => {
//             const id = req.params.id;
//             const updatedRecipe = req.body;
//             const filter = { _id: new ObjectId(id) };
//             const options = { upsert: false };
//             const updateDoc = {
//                 $set: {
//                     image: updatedRecipe.image,
//                     title: updatedRecipe.title,
//                     ingredients: updatedRecipe.ingredients,
//                     instructions: updatedRecipe.instructions,
//                     cuisineType: updatedRecipe.cuisineType,
//                     preparationTime: updatedRecipe.preparationTime,
//                     categories: updatedRecipe.categories,
//                     // Do NOT update likeCount here directly from the form,
//                     // as it's handled by a separate like endpoint.
//                 },
//             };
//             const result = await recipesCollection.updateOne(filter, updateDoc, options);
//             res.send(result);
//         });

//         // 7. Delete a Recipe (DELETE /recipes/:id) - ALREADY IMPLEMENTED
//         app.delete('/recipes/:id', async (req, res) => {
//             const id = req.params.id;
//             const query = { _id: new ObjectId(id) };
//             const result = await recipesCollection.deleteOne(query);
//             res.send(result);
//         });

//         // 8. Manage Like Counts (PUT /recipes/:id/like) - ALREADY IMPLEMENTED
//         app.put('/recipes/:id/like', async (req, res) => {
//             const id = req.params.id;
//             const { userEmail } = req.body;
//             const filter = { _id: new ObjectId(id) };

//             const recipe = await recipesCollection.findOne(filter);

//             if (!recipe) {
//                 return res.status(404).send({ message: "Recipe not found" });
//             }

//             if (recipe.creatorEmail && recipe.creatorEmail === userEmail) {
//                 return res.status(403).send({ message: "You cannot like your own recipe." });
//             }

//             const updateDoc = {
//                 $inc: { likeCount: 1 }
//             };
//             const result = await recipesCollection.updateOne(filter, updateDoc);
//             res.send(result);
//         });


//         // --- End API Endpoints ---

//     } finally {
//         // client.close(); // Keep this commented out for a running server
//     }
// }
// run().catch(console.dir);

// app.get('/', (req, res) => {
//     res.send("Recipe Book server is running...")
// })

// app.listen(port, () => {
//     console.log(`Recipe Book server listening on port ${port}`)
// })
