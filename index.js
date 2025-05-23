const express = require('express');
const cors = require('cors');
console.log("SERVER STARTUP: Index.js version 5.0 is now running!");
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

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
        const usersCollection = recipebookDatabase.collection("users");

        await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");



        //  Add a new recipe 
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


        /* fetch all recipes including sorting */
        app.get('/recipes', async (req, res) => {
            try {
                const { cuisineType } = req.query; 

                let query = {}; 

                if (cuisineType) {
                    query = { cuisineType: cuisineType };
                }

                const cursor = recipesCollection.find(query); 
                const recipes = await cursor.toArray();
                res.send(recipes);
            } catch (error) {
                console.error("Error fetching recipes with filter:", error); 
                res.status(500).send({ message: "Failed to fetch recipes." });
            }
        });



        //  Fetch Top 6 Recipes by Likes 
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

        //   Fetch Recipes by User 
        app.get('/recipes/user', async (req, res) => {
            console.log("DEBUG: Entered /recipes/user endpoint. Query email:", req.query.email);
            const creatorEmail = req.query.email; // email from query parameter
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

        //   Fetch a Single Recipe by ID  
        app.get('/recipes/:id', async (req, res) => {
            const id = req.params.id;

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

        //  Update a Recipe 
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

        //  Delete a Recipe 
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

        //  Manage Like Counts 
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




    } finally {

    }
}
run().catch(console.dir);

app.get('/', (req, res) => {
    res.send("Recipe Book server is running...")
})

app.listen(port, () => {
    console.log(`Recipe Book server listening on port ${port}`)
})
