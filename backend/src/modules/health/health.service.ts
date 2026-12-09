import mongoose from 'mongoose';

export const healthService = {
  getHealth() {
    return {
      status: 'UP',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  },

  getLiveness() {
    return {
      status: 'UP',
      timestamp: new Date().toISOString(),
    };
  },

  async getReadiness() {
    let databaseReady = false;

    try {
      if (
        mongoose.connection.readyState === 1 &&
        mongoose.connection.db
      ) {
        await mongoose.connection.db.admin().command(
          { ping: 1 },
          { timeoutMS: 2000 }
        );

        databaseReady = true;
      }
    } catch {
      databaseReady = false;
    }

    return {
      status: databaseReady ? 'READY' : 'NOT_READY',

      checks: {
        database: databaseReady ? 'UP' : 'DOWN',
      },

      timestamp: new Date().toISOString(),
    };
  },
};