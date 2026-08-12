# Weather Now

This is my weather app project! You search for any city and it shows you the current weather, a 7 day forecast, and an hourly forecast for whatever day you pick. I built the whole UI first with HTML and Tailwind, and then came back and added the JavaScript to make it actually work with real data.

## What it does

- You type a city name in the search bar and hit Search (or just press Enter)
- It shows the current temp, the weather icon, feels like temp, humidity, wind speed, and precipitation
- Below that there's a 7 day forecast with high and low temps for each day
- On the side there's an hourly forecast, and you can click the day dropdown to see the hours for a different day
- There's also a Units button that switches everything between Celsius/km/h and Fahrenheit/mph

## How I built it

For the weather data I'm using Open-Meteo, which is a free weather API that doesn't need you to sign up for an API key or anything, which was perfect since I just needed to get something working.

The tricky part is that weather APIs don't understand city names, they only understand latitude and longitude. So searching actually happens in two steps. First I send the city name to Open-Meteo's geocoding endpoint, which sends back the coordinates for that place. Then I take those coordinates and send them to the actual weather endpoint, which sends back all the current, hourly, and daily data.

Once I have that data back, I just grab all the elements I need with `document.querySelector` and update their `textContent` or their `src` if it's an image. I gave a lot of my HTML elements ids like `day0Name`, `day1Name` etc so I could loop through them with a for loop instead of writing the same code 7 times for each day and 8 times for each hour.

One thing I had to figure out was how to turn a weather code (Open-Meteo just gives you a number like 0 or 61 or 95) into the right icon image. I wrote a function called `getWeatherIcon` that checks what range the number falls into and returns the matching image path, like anything between 51 and 67 counts as rain.

For the units toggle, instead of calling the API again every time you switch, I just kept the original data saved in a variable and wrote small functions to convert celsius to fahrenheit and km/h to mph on the fly, then re-render everything using whichever unit is currently selected.

## Why I did it this way

I could have made a bunch of separate fetch calls for random little things, but I liked splitting it into clear steps: get coordinates, get weather, then render. It made it way easier to test each piece on its own in the console before plugging it all together, instead of debugging one giant function.

## Stuff I'd still like to improve

- Right now if you search a city that doesn't exist it just shows an alert, could make that look nicer
- The hourly forecast always starts around 9am for whatever day you pick, could make it smarter based on the actual time
- Loading state while the fetch is happening would be a nice touch so it doesn't feel frozen