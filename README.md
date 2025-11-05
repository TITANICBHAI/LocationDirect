# Multi-Tool App for Feature Phones

A complete web application optimized for Opera Mini 4.4 with useful daily tools.

## Features

- **📍 Location Teller**: Shows your location based on your IP address (country, region, city, coordinates, timezone)
- **📝 Text Editor**: Write and download notes as .txt files (server-side download for old browser compatibility)
- **🔢 Calculator**: Full-featured calculator with basic math operations
- **🔄 Unit Converter**: Convert temperature (C/F/K), length (m/ft/in/km), and weight (kg/lb/g)
- **🎲 Random Number Generator**: Generate random numbers within any range
- **📊 QR Code Generator**: Create QR codes for text, URLs, or any data
- **Feature Phone Friendly**: Works perfectly on Opera Mini 4.4 and older browsers
- **Lightweight**: Fast loading, minimal dependencies

## Deploying to Render

1. Create a new Web Service on Render
2. Connect your GitHub repository
3. Use these settings:
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
   - **Environment**: Node
4. Deploy!

Render will automatically assign a port via `process.env.PORT`, which the app handles correctly.

## How It Works

- **Location**: Uses ip-api.com (free, no API key required) to get location from IP
- **Text Download**: Server-side download endpoint compatible with old browsers
- **QR Codes**: Uses qrserver.com API (free, no key required)
- **Caching**: 5-minute IP cache to reduce API calls and improve performance
- **All calculations**: Done client-side with simple JavaScript compatible with Opera Mini 4.4

## Why Node.js?

Node.js runs on the **server** (Render), not on your phone. Your Opera Mini 4.4 browser just displays the webpage - all the heavy work happens on the server. This works with both Node.js and Python backends!

## Local Development

```bash
npm install
npm start
```

Visit `http://localhost:5000`

## Technologies

- Node.js with Express
- Vanilla JavaScript (ES5 compatible)
- Simple HTML/CSS (Opera Mini compatible)
