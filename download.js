const axios = require('axios');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const { includes } = require('lodash');
const https = require('https');

const VALID_EXTNAMES = ['.jpg', '.jpeg', '.png', '.wep'];
const FgGreen = '\x1b[32m';
const FgRed = '\x1b[31m';
const Reset = '\x1b[0m';

const imageUrl = fs.readFileSync('./image.txt', 'utf8');
const downloadPath = './images';

const agent = new https.Agent({
    rejectUnauthorized: false, // WARNING: Do not use in production
});

const resizecConfig = {
    length: 600,
    width: 600,
};

const getExtension = (filename) => {
    return path.extname(filename);
};

const validExtensions = (filename) => {
    const extension = getExtension(filename);
    return includes(VALID_EXTNAMES, extension);
};

const parseImageUrl = (urlString) => {
    let imageStrArr = urlString.split(',');
    imageStrArr = imageStrArr.map((i) => i.trim());
    return imageStrArr;
};

const generateDlFilePath = (imgStr) => {
    let baseName = path.basename(imgStr);
    baseName = baseName.split('?')[0]; //remove query parameters
    baseName = decodeURI(baseName);
    const dlFilePath = `${downloadPath}/${baseName}`;
    const absolutePath = path.resolve(dlFilePath);
    return absolutePath;
};

console.log(downloadPath);
console.log(parseImageUrl(imageUrl));

const logSuccess = (message) => {
    console.log(`${FgGreen}${message}${Reset}`);
};

const logError = (message) => {
    console.log(`${FgRed}${message}${Reset}`);
};

// Function to add border to image
async function addBorderToImage(imageBuffer) {
    const borderWidth = 100; // Width of the border in pixels
    const borderColor = [255, 255, 255]; // Border color (e.g., red)
    // Create Sharp object from image buffer
    const image = sharp(imageBuffer);
    const imageInfo = await image.metadata();
    const { format: imageFormat } = imageInfo;

    // Get image metadata (width, height, etc.)
    //   const metadata = await image.metadata();

    //   // Calculate new dimensions including border
    //   const newWidth = metadata.width + 2 * borderWidth;
    //   const newHeight = metadata.height + 2 * borderWidth;

    // Determine longer side (width or height)
    const longerSide = Math.max(imageInfo.width, imageInfo.height);
    // const shorterSide = Math.min(imageInfo.width, imageInfo.height);

    // Calculate border size needed to make shorter side equal to longer side
    // const borderSize = (longerSide - shorterSide) / 2;

    // Add border to the image
    let modImageBuffer = await image
        .resize(longerSide, longerSide, { fit: 'contain', background: 'white' })
        .extend({
            top: borderWidth,
            bottom: borderWidth,
            left: borderWidth,
            right: borderWidth,
            background: {
                r: borderColor[0],
                g: borderColor[1],
                b: borderColor[2],
                alpha: 1,
            },
        })
        .toBuffer();

    // Resize the image to 600 pixels width (maintaining aspect ratio)
    modImageBuffer = await sharp(modImageBuffer)
        .resize(
            resizecConfig.width, // width
            resizecConfig.length // height
            // { fit: 'contain' } // options
        )
        .toBuffer();

    console.log('File Format', imageFormat);
    if (imageFormat === 'png' || imageFormat === 'webp') {
        modImageBuffer = await sharp(modImageBuffer)
            .toFormat('jpeg')
            .toBuffer();
    }

    return {
        imageFormat,
        imageBuffer: modImageBuffer,
        // imageBuffer: borderedImageBuffer,
    };
}

async function downloadFile(url) {
    console.log('Starting download...');
    const imageUrlArr = parseImageUrl(url);
    const imageArrLen = imageUrlArr.length;

    for (const [idx, imgUrl] of imageUrlArr.entries()) {
        const imageNo = idx + 1;
        try {
            console.log(`Downloading image ${imageNo}/${imageArrLen} ...`);
            const response = await axios({
                method: 'GET',
                url: imgUrl,
                responseType: 'arraybuffer',
                httpsAgent: agent,
            });

            let filePath = generateDlFilePath(imgUrl);

            const { imageFormat, imageBuffer } = await addBorderToImage(
                response.data
            );

            // Write the modified image buffer to a file
            if (!validExtensions(filePath)) {
                filePath += `.${imageFormat}`;
            }
            fs.writeFileSync(filePath, imageBuffer);
            logSuccess(`Success download. Save in ${filePath}`);
        } catch (error) {
            logError(`Error image download. Error: ${error.message}`);
        }
    }
}

downloadFile(imageUrl);
