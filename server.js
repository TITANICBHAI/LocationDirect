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

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Location Teller server running on port ${PORT}`);
});
