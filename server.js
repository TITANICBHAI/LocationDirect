import express from 'express';
import fetch from 'node-fetch';

const app = express();
const PORT = 5000;

app.use(express.static('public'));

app.get('/api/location', async (req, res) => {
  try {
    const clientIP = req.headers['x-forwarded-for']?.split(',')[0].trim() || 
                     req.connection.remoteAddress || 
                     req.socket.remoteAddress;
    
    const response = await fetch(`http://ip-api.com/json/${clientIP}`);
    const data = await response.json();
    
    if (data.status === 'success') {
      res.json({
        success: true,
        ip: data.query,
        country: data.country,
        region: data.regionName,
        city: data.city,
        zip: data.zip,
        lat: data.lat,
        lon: data.lon,
        timezone: data.timezone,
        isp: data.isp
      });
    } else {
      res.json({
        success: false,
        message: 'Could not determine location'
      });
    }
  } catch (error) {
    console.error('Error fetching location:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching location data'
    });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Location Teller server running on port ${PORT}`);
});
