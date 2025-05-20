const express = require('express');
const cors = require('cors');
const app = express();
require('dotenv').config();
const port = process.env.PORT || 3000;
app.use(cors());
app.use(express.json());

const { MongoClient, ServerApiVersion } = require('mongodb');
const uri = `mongodb+srv://<db_username>:<db_password>@paul56.15ncfnv.mongodb.net/?retryWrites=true&w=majority&appName=Paul56`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

app.get('/', (req, res) => {
  res.send("coffee is boiling..")
})



app.listen(port, (req, res) => {
  console.log(`port no is ${port}`)
})