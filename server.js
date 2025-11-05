import express from 'express';

const app = express();
const PORT = process.env.PORT || 5000;

const ipCache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

app.set('trust proxy', true);
app.use(express.static('public', {
  maxAge: '1d',
  etag: true
}));
app.use(express.urlencoded({ extended: true }));

app.get('/api/location', async (req, res) => {
  try {
    const clientIP = req.ip || 
                     req.headers['x-forwarded-for']?.split(',')[0].trim() || 
                     req.connection.remoteAddress || 
                     req.socket.remoteAddress;
    
    const cached = ipCache.get(clientIP);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return res.json(cached.data);
    }
    
    const isPrivateIP = /^(10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|192\.168\.|127\.|::1|fe80:)/i.test(clientIP);
    
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    
    try {
      const response = await fetch(`http://ip-api.com/json/${clientIP}`, {
        signal: controller.signal
      });
      clearTimeout(timeout);
      
      if (!response.ok) {
        throw new Error(`API responded with status ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.status === 'success') {
        const locationData = {
          success: true,
          ip: data.query,
          country: data.country,
          region: data.regionName,
          city: data.city,
          zip: data.zip,
          lat: data.lat,
          lon: data.lon,
          timezone: data.timezone,
          isp: data.isp,
          isProxy: false,
          warning: null
        };
        
        if (isPrivateIP || data.isp?.toLowerCase().includes('opera')) {
          locationData.isProxy = true;
          locationData.warning = 'Showing proxy server location. Your actual location may differ.';
        }
        
        ipCache.set(clientIP, {
          data: locationData,
          timestamp: Date.now()
        });
        
        if (ipCache.size > 100) {
          const firstKey = ipCache.keys().next().value;
          ipCache.delete(firstKey);
        }
        
        res.json(locationData);
      } else {
        res.json({
          success: false,
          message: 'Could not determine location'
        });
      }
    } catch (fetchError) {
      clearTimeout(timeout);
      if (fetchError.name === 'AbortError') {
        throw new Error('Request timeout');
      }
      throw fetchError;
    }
  } catch (error) {
    console.error('Error fetching location:', error.message);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch location. Please try again.'
    });
  }
});

app.post('/api/download', (req, res) => {
  const text = req.body.text || '';
  const filename = 'note_' + Date.now() + '.txt';
  
  res.setHeader('Content-Type', 'text/plain');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(text);
});

app.get('/api/qr', (req, res) => {
  const text = req.query.text;
  
  if (!text) {
    return res.json({
      success: false,
      message: 'Text parameter is required'
    });
  }
  
  if (text.length > 500) {
    return res.json({
      success: false,
      message: 'Text too long (max 500 characters)'
    });
  }
  
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(text)}`;
  
  res.json({
    success: true,
    url: qrUrl
  });
});

app.get('/api/weather', async (req, res) => {
  try {
    const clientIP = req.ip || 
                     req.headers['x-forwarded-for']?.split(',')[0].trim() || 
                     req.connection.remoteAddress || 
                     req.socket.remoteAddress;
    
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    
    try {
      const locationResponse = await fetch(`http://ip-api.com/json/${clientIP}`, {
        signal: controller.signal
      });
      clearTimeout(timeout);
      
      if (!locationResponse.ok) {
        throw new Error('Failed to get location');
      }
      
      const locationData = await locationResponse.json();
      
      if (locationData.status !== 'success') {
        throw new Error('Location lookup failed');
      }
      
      const lat = locationData.lat;
      const lon = locationData.lon;
      
      const weatherTimeout = setTimeout(() => controller.abort(), 5000);
      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&temperature_unit=celsius`,
        { signal: controller.signal }
      );
      clearTimeout(weatherTimeout);
      
      if (!weatherResponse.ok) {
        throw new Error('Failed to get weather data');
      }
      
      const weatherData = await weatherResponse.json();
      
      const weatherCodes = {
        0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
        45: 'Foggy', 48: 'Foggy', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
        61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
        80: 'Light showers', 81: 'Showers', 82: 'Heavy showers', 95: 'Thunderstorm'
      };
      
      const temp = Math.round(weatherData.current.temperature_2m);
      const tempF = Math.round((temp * 9/5) + 32);
      const condition = weatherCodes[weatherData.current.weather_code] || 'Unknown';
      const humidity = weatherData.current.relative_humidity_2m;
      const windSpeed = Math.round(weatherData.current.wind_speed_10m);
      
      res.json({
        success: true,
        location: `${locationData.city}, ${locationData.country}`,
        temp: temp,
        tempF: tempF,
        condition: condition,
        humidity: humidity,
        wind: `${windSpeed} km/h`
      });
      
    } catch (fetchError) {
      clearTimeout(timeout);
      if (fetchError.name === 'AbortError') {
        throw new Error('Request timeout');
      }
      throw fetchError;
    }
  } catch (error) {
    console.error('Error fetching weather:', error.message);
    res.status(500).json({
      success: false,
      message: 'Unable to fetch weather. Please try again.'
    });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Location Teller server running on port ${PORT}`);
});
