// Synchronous code
let x = 5;
console.log("Value:", x);  // Value: 5

// Arrays and objects
let arr = [1, 2, 3];
console.log(arr);  // [1,2,3]

let obj = { name: "John", age: 30 };
console.log(obj);  // {"name":"John","age":30}

// Async/await with API calls
async function fetchData() {
    const response = await fetch('https://jsonplaceholder.typicode.com/todos/1');
    const data = await response.json();
    console.log(data);  // Shows API response!
}
fetchData();

// Promises
Promise.resolve("Hello")
    .then(msg => {
        console.log(msg);  // Hello
    });

// setTimeout
setTimeout(() => {
    console.log("Delayed message");  // Delayed message
}, 1000);
