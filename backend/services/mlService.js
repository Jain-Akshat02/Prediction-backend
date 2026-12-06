const axios = require('axios');

const ML_SERVICE_URL = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

const predict = async (data) => {
  const response = await axios.post(
    `${ML_SERVICE_URL}/predict`,
    data
  );

  console.log('ML model response:', response.data);

  return response.data;
};

module.exports = {
  predict
};