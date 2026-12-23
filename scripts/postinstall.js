const { version } = require('../package.json');

function postInstall() {
    console.log(`Echo v${version} installed. Run echo-ai start to get started.`);
}

if (require.main === module) {
    postInstall();
}

module.exports = postInstall;
