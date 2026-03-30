const arrayData = [23, 45, 2, 12, 9, 4];


const newArray = arrayData.reduce((accum, currVal)=> {
return accum > currVal ? accum: currVal;


}, 0);



console.log(newArray);


