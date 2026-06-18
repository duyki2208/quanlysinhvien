const mongoose = require('mongoose');

const mongoURI = "mongodb+srv://tungdev64:5ribLaqegwOLJunJ@school1.3i3e0m5.mongodb.net/school"
mongoose.connect(mongoURI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
}).then(() => {
  console.log("Connected to MongoDB!" , mongoURI);
}).catch(err => {
  console.error("Failed to connect to MongoDB:", err.message);
});

async function runInTransaction(callback) {
  if (typeof callback !== 'function') {
    throw new Error('Callback must be a function');
  }

  // lấy session từ mongoose
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const callbackResult = await callback(session);
    await session.commitTransaction();
    return callbackResult;
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    console.error('Transaction aborted.', error);
    if (error) {
      error.error = {
        ...(error?.error || {}),
        transaction: 'aborted'
      };
    }
    throw error;
  } finally {
    try {
      await session.endSession();
    } catch (error) {
      console.error('Error closing session:', error);
    }
  }
}

module.exports = {
  runInTransaction,
};
